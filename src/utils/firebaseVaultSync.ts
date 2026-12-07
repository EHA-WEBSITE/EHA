import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {signInWithPopup} from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {saveAdminVaultMirror} from './adminVaultMirror';
import {safeReadJson} from './apiClient';

export const EHA_ADMIN_EMAIL = 'issa.hesham20@gmail.com';

export interface VaultUserPayload {
  id: string;
  email: string;
  username?: string | null;
  name: string;
  bio?: string | null;
  specialty?: string | null;
  avatar_url?: string | null;
  role: 'admin' | 'user';
  password_hash: string;
  passcode_enc?: string | null;
  recovery_code_hash?: string | null;
  subscription_months?: number | null;
  subscription_started_at?: string | null;
  subscription_expires_at?: string | null;
  is_active: number;
  approval_status?: string | null;
  allowed_sections?: string | null;
  last_active_at?: string | null;
  created_at: string;
}

export interface VaultFeaturePayload {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  description: string;
  sectionUrl: string;
  iconName: string;
  createdBy: string;
  createdAt: string;
}

export interface VaultSettingsPayload {
  announcementBanner: string;
  requireManualApproval: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledBuiltInSections: string[];
  siteTagline: string;
}

export interface VaultExportEnvelope {
  exportedAt: string;
  users: VaultUserPayload[];
  features: VaultFeaturePayload[];
  siteSettings: VaultSettingsPayload;
}

function sanitizeId(raw: string, fallbackPrefix = 'rec'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

const FIRESTORE_QUOTA_PAUSE_STORAGE_KEY = 'eha_firestore_write_quota_v1';

function getTodayPacificDateKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function getNextPacificMidnightMs(): number {
  try {
    const now = Date.now();
    // Advance hour by hour until Pacific date flips to tomorrow, giving exact reset boundary
    const todayKey = getTodayPacificDateKey();
    for (let h = 1; h <= 26; h++) {
      const candidate = now + h * 60 * 60 * 1000;
      const key = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Los_Angeles',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(candidate));
      if (key !== todayKey) {
        return candidate;
      }
    }
  } catch {
    // ignore Intl error
  }
  return Date.now() + 12 * 60 * 60 * 1000;
}

function readPersistedQuotaPauseUntil(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(FIRESTORE_QUOTA_PAUSE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as {dayKey?: string; pausedUntil?: number};
    const until = Number(parsed?.pausedUntil || 0);
    if (parsed?.dayKey === getTodayPacificDateKey() && until > Date.now()) {
      return until;
    }
    window.localStorage.removeItem(FIRESTORE_QUOTA_PAUSE_STORAGE_KEY);
  } catch {
    // ignore storage issues
  }
  return 0;
}

let firestoreQuotaPauseUntil = readPersistedQuotaPauseUntil();
let lastEnsuredAdminUid: string | null = null;
let lastAutoFirestoreSyncAt = 0;
const lastPushedDocSignatures = new Map<string, string>();
let hasSeededDocSignaturesFromCloud = false;

export function isFirestoreQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    const s = String(err || '');
    return /resource-exhausted|quota/i.test(s);
  }
  const code = String((err as {code?: unknown}).code || '');
  const message = String((err as {message?: unknown}).message || '');
  return (
    code === 'resource-exhausted' ||
    /resource-exhausted|quota limit exceeded|free daily (write|read) units/i.test(message)
  );
}

export function isFirestoreQuotaPaused(): boolean {
  if (firestoreQuotaPauseUntil <= Date.now()) {
    firestoreQuotaPauseUntil = readPersistedQuotaPauseUntil();
  }
  return Date.now() < firestoreQuotaPauseUntil;
}

export function markFirestoreQuotaPaused(durationMs?: number): void {
  const until = durationMs ? Date.now() + durationMs : getNextPacificMidnightMs();
  firestoreQuotaPauseUntil = until;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        FIRESTORE_QUOTA_PAUSE_STORAGE_KEY,
        JSON.stringify({dayKey: getTodayPacificDateKey(), pausedUntil: until})
      );
    } catch {
      // ignore quota/storage errors
    }
  }
}

export function clearFirestoreQuotaPause(): void {
  firestoreQuotaPauseUntil = 0;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FIRESTORE_QUOTA_PAUSE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function isFirebaseAdminSignedIn(): boolean {
  const u = auth.currentUser;
  if (!u || !u.email || !u.emailVerified) return false;
  return u.email.trim().toLowerCase() === EHA_ADMIN_EMAIL;
}

export async function connectFirebaseGoogle(): Promise<{
  uid: string;
  email: string;
  displayName: string;
  idToken: string;
}> {
  const cred = await signInWithPopup(auth, googleProvider);
  const idToken = await cred.user.getIdToken();
  const email = (cred.user.email || '').trim().toLowerCase();
  const displayName = (cred.user.displayName || email.split('@')[0] || 'مستخدم EHA').trim();

  return {uid: cred.user.uid, email, displayName, idToken};
}

export async function ensureAdminMarkerInFirestore(): Promise<void> {
  if (!isFirebaseAdminSignedIn() || !auth.currentUser || isFirestoreQuotaPaused()) return;
  const uid = sanitizeId(auth.currentUser.uid, 'admin');
  if (lastEnsuredAdminUid === uid) return;
  const path = `admins/${uid}`;
  try {
    const existing = await getDoc(doc(db, 'admins', uid));
    if (existing.exists() && existing.data()?.email === EHA_ADMIN_EMAIL) {
      lastEnsuredAdminUid = uid;
      return;
    }
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: EHA_ADMIN_EMAIL,
      syncedAt: serverTimestamp(),
    });
    lastEnsuredAdminUid = uid;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function ensureUserCloudProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
}): Promise<void> {
  if (isFirestoreQuotaPaused()) return;
  const uid = sanitizeId(input.uid, 'user');
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const safeRole: 'admin' | 'user' =
      input.email.toLowerCase() === EHA_ADMIN_EMAIL && input.role === 'admin'
        ? 'admin'
        : 'user';
    const nextEmail = input.email.slice(0, 254);
    const nextDisplayName = (input.displayName || 'مستخدم').slice(0, 160);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: nextEmail,
        displayName: nextDisplayName,
        role: safeRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      const targetEmail = (existingData?.email || nextEmail).slice(0, 254);
      const targetDisplay = (nextDisplayName || existingData?.displayName || 'مستخدم').slice(0, 160);
      const targetRole = existingData?.role === 'admin' ? 'admin' : safeRole;
      if (
        existingData?.email === targetEmail &&
        existingData?.displayName === targetDisplay &&
        existingData?.role === targetRole
      ) {
        return;
      }
      await setDoc(ref, {
        uid,
        email: targetEmail,
        displayName: targetDisplay,
        role: targetRole,
        createdAt: existingData?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function parseAllowedSectionsArray(raw: string | null | undefined): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const filtered = parsed
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 50);
    return filtered;
  } catch {
    return undefined;
  }
}

function buildFirestoreUserDoc(u: VaultUserPayload, syncedByUid: string): Record<string, unknown> {
  const recordId = sanitizeId(u.id, 'usr');
  const docObj: Record<string, unknown> = {
    recordId,
    email: String(u.email || '').slice(0, 254),
    name: String(u.name || u.username || u.email || 'User').slice(0, 160),
    role: u.role === 'admin' ? 'admin' : 'user',
    passwordHash: String(u.password_hash || 'placeholder_hash').slice(0, 300),
    isActive: u.is_active !== 0,
    approvalStatus:
      u.approval_status === 'pending' || u.approval_status === 'rejected'
        ? u.approval_status
        : 'approved',
    userCreatedAt: String(u.created_at || new Date().toISOString()).slice(0, 64),
    syncedByUid: sanitizeId(syncedByUid, 'admin'),
    syncedAt: serverTimestamp(),
  };

  if (typeof u.username === 'string' && u.username.trim()) {
    docObj.username = u.username.trim().slice(0, 80);
  }
  if (typeof u.bio === 'string' && u.bio.trim()) {
    docObj.bio = u.bio.trim().slice(0, 600);
  }
  if (typeof u.specialty === 'string' && u.specialty.trim()) {
    docObj.specialty = u.specialty.trim().slice(0, 160);
  }
  if (typeof u.avatar_url === 'string' && u.avatar_url.length > 0 && u.avatar_url.length <= 120000) {
    docObj.avatarUrl = u.avatar_url;
  }
  if (typeof u.passcode_enc === 'string' && u.passcode_enc.length > 0) {
    docObj.passcodeEnc = u.passcode_enc.slice(0, 1000);
  }
  if (typeof u.recovery_code_hash === 'string' && u.recovery_code_hash.length > 0) {
    docObj.recoveryCodeHash = u.recovery_code_hash.slice(0, 300);
  }
  if (typeof u.subscription_months === 'number' && Number.isFinite(u.subscription_months)) {
    docObj.subscriptionMonths = Math.max(0, Math.min(1200, Math.round(u.subscription_months)));
  }
  if (typeof u.subscription_started_at === 'string' && u.subscription_started_at.trim()) {
    docObj.subscriptionStartedAt = u.subscription_started_at.trim().slice(0, 64);
  }
  if (typeof u.subscription_expires_at === 'string' && u.subscription_expires_at.trim()) {
    docObj.subscriptionExpiresAt = u.subscription_expires_at.trim().slice(0, 64);
  }
  const parsedSections = parseAllowedSectionsArray(u.allowed_sections);
  if (parsedSections !== undefined) {
    docObj.allowedSections = parsedSections;
  }
  if (typeof u.last_active_at === 'string' && u.last_active_at.trim()) {
    docObj.lastActiveAt = u.last_active_at.trim().slice(0, 64);
  }

  return docObj;
}

function computeUserSignature(u: VaultUserPayload): string {
  const parsedSections = parseAllowedSectionsArray(u.allowed_sections);
  const normalizedAvatar =
    typeof u.avatar_url === 'string' && u.avatar_url.length > 0 && u.avatar_url.length <= 120000
      ? u.avatar_url
      : '';
  return JSON.stringify({
    id: sanitizeId(u.id, 'usr'),
    email: String(u.email || '').slice(0, 254),
    username: typeof u.username === 'string' ? u.username.trim().slice(0, 80) : '',
    name: String(u.name || u.username || u.email || 'User').slice(0, 160),
    bio: typeof u.bio === 'string' ? u.bio.trim().slice(0, 600) : '',
    specialty: typeof u.specialty === 'string' ? u.specialty.trim().slice(0, 160) : '',
    avatarUrl: normalizedAvatar,
    role: u.role === 'admin' ? 'admin' : 'user',
    passwordHash: String(u.password_hash || 'placeholder_hash').slice(0, 300),
    passcodeEnc: typeof u.passcode_enc === 'string' ? u.passcode_enc.slice(0, 1000) : '',
    recoveryCodeHash:
      typeof u.recovery_code_hash === 'string' ? u.recovery_code_hash.slice(0, 300) : '',
    subscriptionMonths:
      typeof u.subscription_months === 'number' && Number.isFinite(u.subscription_months)
        ? Math.max(0, Math.min(1200, Math.round(u.subscription_months)))
        : null,
    subscriptionStartedAt:
      typeof u.subscription_started_at === 'string' ? u.subscription_started_at.trim().slice(0, 64) : '',
    subscriptionExpiresAt:
      typeof u.subscription_expires_at === 'string' ? u.subscription_expires_at.trim().slice(0, 64) : '',
    isActive: u.is_active !== 0,
    approvalStatus:
      u.approval_status === 'pending' || u.approval_status === 'rejected'
        ? u.approval_status
        : 'approved',
    allowedSections: parsedSections ?? null,
    userCreatedAt: String(u.created_at || '').slice(0, 64),
  });
}

function computeFeatureSignature(f: VaultFeaturePayload): string {
  return JSON.stringify({
    id: sanitizeId(f.id, 'feat'),
    slug: String(f.slug || '').slice(0, 120),
    titleAr: String(f.titleAr || '').slice(0, 120),
    titleEn: String(f.titleEn || f.titleAr || '').slice(0, 120),
    description: String(f.description || '').slice(0, 600),
    sectionUrl: String(f.sectionUrl || '').slice(0, 500),
    iconName: String(f.iconName || 'Sparkles').slice(0, 64),
  });
}

function computeSettingsSignature(s: VaultSettingsPayload): string {
  return JSON.stringify({
    announcementBanner: String(s.announcementBanner || '').slice(0, 400),
    requireManualApproval: Boolean(s.requireManualApproval),
    maintenanceMode: Boolean(s.maintenanceMode),
    maintenanceMessage: String(s.maintenanceMessage || '').slice(0, 400),
    disabledBuiltInSections: Array.isArray(s.disabledBuiltInSections)
      ? s.disabledBuiltInSections.filter((x): x is string => typeof x === 'string').slice(0, 50)
      : [],
    siteTagline: String(s.siteTagline || '').slice(0, 200),
  });
}

export async function pushVaultToFirestore(
  vault: VaultExportEnvelope,
  existingCloud?: {
    users: VaultUserPayload[];
    features: VaultFeaturePayload[];
    siteSettings: VaultSettingsPayload | null;
  }
): Promise<{
  pushedUsers: number;
  pushedFeatures: number;
  writtenDocs: number;
}> {
  if (!isFirebaseAdminSignedIn() || !auth.currentUser) {
    throw new Error('FIREBASE_ADMIN_REQUIRED');
  }
  if (isFirestoreQuotaPaused()) {
    return {
      pushedUsers: (vault.users || []).length,
      pushedFeatures: (vault.features || []).length,
      writtenDocs: 0,
    };
  }
  const syncedByUid = sanitizeId(auth.currentUser.uid, 'admin');

  // If caller didn't pass existingCloud and we haven't seeded signatures yet, pull once to avoid writing unchanged docs
  let cloudSnapshot = existingCloud;
  if (!cloudSnapshot && !hasSeededDocSignaturesFromCloud) {
    cloudSnapshot = await pullVaultFromFirestore().catch(() => undefined);
  }

  const cloudUserSigById = new Map<string, string>();
  const cloudFeatSigById = new Map<string, string>();
  let cloudSettingsSig: string | null = null;

  if (cloudSnapshot) {
    for (const cu of cloudSnapshot.users) {
      const recId = sanitizeId(cu.id, 'usr');
      const sig = computeUserSignature(cu);
      cloudUserSigById.set(recId, sig);
      lastPushedDocSignatures.set(`u:${recId}`, sig);
    }
    for (const cf of cloudSnapshot.features) {
      const featId = sanitizeId(cf.id, 'feat');
      const sig = computeFeatureSignature(cf);
      cloudFeatSigById.set(featId, sig);
      lastPushedDocSignatures.set(`f:${featId}`, sig);
    }
    if (cloudSnapshot.siteSettings) {
      cloudSettingsSig = computeSettingsSignature(cloudSnapshot.siteSettings);
      lastPushedDocSignatures.set('s:global', cloudSettingsSig);
    }
    hasSeededDocSignaturesFromCloud = true;
  }

  const ops: Array<{
    sigKey: string;
    sigVal: string;
    collectionName: string;
    docId: string;
    data: Record<string, unknown>;
  }> = [];

  for (const u of vault.users || []) {
    if (!u?.id || !u?.email || !u?.password_hash) continue;
    const recordId = sanitizeId(u.id, 'usr');
    const sigVal = computeUserSignature(u);
    const knownSig = cloudSnapshot
      ? cloudUserSigById.get(recordId)
      : lastPushedDocSignatures.get(`u:${recordId}`);
    if (knownSig === sigVal) continue;

    ops.push({
      sigKey: `u:${recordId}`,
      sigVal,
      collectionName: 'eha_vault_users',
      docId: recordId,
      data: buildFirestoreUserDoc(u, syncedByUid),
    });
  }

  for (const f of vault.features || []) {
    if (!f?.id || !f?.slug || !f?.titleAr || !f?.sectionUrl) continue;
    const featureId = sanitizeId(f.id, 'feat');
    const sigVal = computeFeatureSignature(f);
    const knownSig = cloudSnapshot
      ? cloudFeatSigById.get(featureId)
      : lastPushedDocSignatures.get(`f:${featureId}`);
    if (knownSig === sigVal) continue;

    ops.push({
      sigKey: `f:${featureId}`,
      sigVal,
      collectionName: 'eha_vault_features',
      docId: featureId,
      data: {
        featureId,
        slug: String(f.slug).slice(0, 120),
        titleAr: String(f.titleAr).slice(0, 120),
        titleEn: String(f.titleEn || f.titleAr).slice(0, 120),
        description: String(f.description || '').slice(0, 600),
        sectionUrl: String(f.sectionUrl).slice(0, 500),
        iconName: String(f.iconName || 'Sparkles').slice(0, 64),
        createdBy: String(f.createdBy || EHA_ADMIN_EMAIL).slice(0, 160),
        featureCreatedAt: String(f.createdAt || new Date().toISOString()).slice(0, 64),
        syncedByUid,
        syncedAt: serverTimestamp(),
      },
    });
  }

  const s = vault.siteSettings;
  if (s) {
    const sigVal = computeSettingsSignature(s);
    const knownSig = cloudSnapshot
      ? cloudSettingsSig
      : lastPushedDocSignatures.get('s:global');
    if (knownSig !== sigVal) {
      ops.push({
        sigKey: 's:global',
        sigVal,
        collectionName: 'eha_vault_settings',
        docId: 'global',
        data: {
          announcementBanner: String(s.announcementBanner || '').slice(0, 400),
          requireManualApproval: Boolean(s.requireManualApproval),
          maintenanceMode: Boolean(s.maintenanceMode),
          maintenanceMessage: String(s.maintenanceMessage || '').slice(0, 400),
          disabledBuiltInSections: Array.isArray(s.disabledBuiltInSections)
            ? s.disabledBuiltInSections.filter((x): x is string => typeof x === 'string').slice(0, 50)
            : [],
          siteTagline: String(s.siteTagline || '').slice(0, 200),
          syncedByUid,
          syncedAt: serverTimestamp(),
        },
      });
    }
  }

  if (ops.length === 0) {
    return {
      pushedUsers: (vault.users || []).length,
      pushedFeatures: (vault.features || []).length,
      writtenDocs: 0,
    };
  }

  await ensureAdminMarkerInFirestore();
  if (isFirestoreQuotaPaused()) {
    return {
      pushedUsers: (vault.users || []).length,
      pushedFeatures: (vault.features || []).length,
      writtenDocs: 0,
    };
  }

  // Commit in chunks <= 400 operations per Firestore batch limit
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, op.collectionName, op.docId), op.data);
    }
    try {
      await batch.commit();
      for (const op of chunk) {
        lastPushedDocSignatures.set(op.sigKey, op.sigVal);
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markFirestoreQuotaPaused();
        return {
          pushedUsers: (vault.users || []).length,
          pushedFeatures: (vault.features || []).length,
          writtenDocs: 0,
        };
      }
      handleFirestoreError(err, OperationType.WRITE, chunk[0]?.collectionName || 'eha_vault_users');
    }
  }

  return {
    pushedUsers: (vault.users || []).length,
    pushedFeatures: (vault.features || []).length,
    writtenDocs: ops.length,
  };
}

export async function pullVaultFromFirestore(): Promise<{
  users: VaultUserPayload[];
  features: VaultFeaturePayload[];
  siteSettings: VaultSettingsPayload | null;
}> {
  if (!isFirebaseAdminSignedIn()) {
    throw new Error('FIREBASE_ADMIN_REQUIRED');
  }
  if (isFirestoreQuotaPaused()) {
    return {users: [], features: [], siteSettings: null};
  }

  let users: VaultUserPayload[] = [];
  let features: VaultFeaturePayload[] = [];
  let siteSettings: VaultSettingsPayload | null = null;

  try {
    const snap = await getDocs(collection(db, 'eha_vault_users'));
    users = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.recordId || d.id),
        email: String(data.email || ''),
        username: typeof data.username === 'string' ? data.username : null,
        name: String(data.name || ''),
        bio: typeof data.bio === 'string' ? data.bio : null,
        specialty: typeof data.specialty === 'string' ? data.specialty : null,
        avatar_url: typeof data.avatarUrl === 'string' ? data.avatarUrl : null,
        role: data.role === 'admin' ? 'admin' : 'user',
        password_hash: String(data.passwordHash || ''),
        passcode_enc: typeof data.passcodeEnc === 'string' ? data.passcodeEnc : null,
        recovery_code_hash: typeof data.recoveryCodeHash === 'string' ? data.recoveryCodeHash : null,
        subscription_months:
          typeof data.subscriptionMonths === 'number' ? data.subscriptionMonths : null,
        subscription_started_at:
          typeof data.subscriptionStartedAt === 'string' ? data.subscriptionStartedAt : null,
        subscription_expires_at:
          typeof data.subscriptionExpiresAt === 'string' ? data.subscriptionExpiresAt : null,
        is_active: data.isActive === false ? 0 : 1,
        approval_status:
          typeof data.approvalStatus === 'string' ? data.approvalStatus : 'approved',
        allowed_sections: Array.isArray(data.allowedSections)
          ? JSON.stringify(data.allowedSections)
          : null,
        last_active_at: typeof data.lastActiveAt === 'string' ? data.lastActiveAt : null,
        created_at: String(data.userCreatedAt || new Date().toISOString()),
      };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return {users, features, siteSettings};
    }
    handleFirestoreError(err, OperationType.LIST, 'eha_vault_users');
  }

  try {
    const featSnap = await getDocs(collection(db, 'eha_vault_features'));
    features = featSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.featureId || d.id),
        slug: String(data.slug || ''),
        titleAr: String(data.titleAr || ''),
        titleEn: String(data.titleEn || ''),
        description: String(data.description || ''),
        sectionUrl: String(data.sectionUrl || ''),
        iconName: String(data.iconName || 'Sparkles'),
        createdBy: String(data.createdBy || EHA_ADMIN_EMAIL),
        createdAt: String(data.featureCreatedAt || new Date().toISOString()),
      };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return {users, features, siteSettings};
    }
    handleFirestoreError(err, OperationType.LIST, 'eha_vault_features');
  }

  try {
    const settingsSnap = await getDoc(doc(db, 'eha_vault_settings', 'global'));
    if (settingsSnap.exists()) {
      const s = settingsSnap.data();
      siteSettings = {
        announcementBanner: String(s.announcementBanner || ''),
        requireManualApproval: Boolean(s.requireManualApproval),
        maintenanceMode: Boolean(s.maintenanceMode),
        maintenanceMessage: String(s.maintenanceMessage || ''),
        disabledBuiltInSections: Array.isArray(s.disabledBuiltInSections)
          ? s.disabledBuiltInSections.filter((x): x is string => typeof x === 'string')
          : [],
        siteTagline: String(s.siteTagline || ''),
      };
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return {users, features, siteSettings};
    }
    handleFirestoreError(err, OperationType.GET, 'eha_vault_settings/global');
  }

  return {users, features, siteSettings};
}

export async function deleteVaultUserFromFirestore(userId: string): Promise<void> {
  if (!isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) return;
  const docId = sanitizeId(userId, 'usr');
  lastPushedDocSignatures.delete(`u:${docId}`);
  try {
    await deleteDoc(doc(db, 'eha_vault_users', docId));
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return;
    }
    handleFirestoreError(err, OperationType.DELETE, `eha_vault_users/${docId}`);
  }
}

export async function deleteVaultFeatureFromFirestore(featureId: string): Promise<void> {
  if (!isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) return;
  const docId = sanitizeId(featureId, 'feat');
  lastPushedDocSignatures.delete(`f:${docId}`);
  try {
    await deleteDoc(doc(db, 'eha_vault_features', docId));
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return;
    }
    handleFirestoreError(err, OperationType.DELETE, `eha_vault_features/${docId}`);
  }
}

export async function syncVaultBidirectionally(
  apiFetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  options?: {pushChangesBack?: boolean}
): Promise<{
  synced: boolean;
  restoredUsers: number;
  restoredFeatures: number;
  pushedUsers: number;
  addedUserNames: string[];
}> {
  if (!isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) {
    return {synced: false, restoredUsers: 0, restoredFeatures: 0, pushedUsers: 0, addedUserNames: []};
  }

  const pushChangesBack = options?.pushChangesBack !== false;

  // 1. Pull cloud vault from Firestore + export current server vault
  let cloudVault: {
    users: VaultUserPayload[];
    features: VaultFeaturePayload[];
    siteSettings: VaultSettingsPayload | null;
  };
  let localRes: Response;
  try {
    [cloudVault, localRes] = await Promise.all([
      pullVaultFromFirestore(),
      apiFetchFn('/api/admin/vault/export'),
    ]);
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return {synced: false, restoredUsers: 0, restoredFeatures: 0, pushedUsers: 0, addedUserNames: []};
    }
    throw err;
  }

  if (!localRes.ok) {
    throw new Error('تعذر قراءة خزنة الخادم المحلية.');
  }
  const localJson = await safeReadJson<{vault: VaultExportEnvelope}>(localRes);
  const localVault = localJson.vault;

  const localById = new Map((localVault.users || []).map((u) => [u.id, u]));
  const localByEmail = new Map((localVault.users || []).map((u) => [u.email.toLowerCase(), u]));
  const localFeatureIds = new Set((localVault.features || []).map((f) => f.id));

  // Restore any users from Firestore missing locally OR needing updates
  const usersToImport = cloudVault.users.filter((cu) => {
    const localMatch = localById.get(cu.id) || localByEmail.get(cu.email.toLowerCase());
    if (!localMatch) return true;
    if (!localMatch.passcode_enc && cu.passcode_enc) return true;
    if (localMatch.approval_status === 'pending' && cu.approval_status !== 'pending') return true;
    if (!localMatch.username && cu.username) return true;
    if (localMatch.subscription_expires_at !== cu.subscription_expires_at && cu.subscription_expires_at) {
      return true;
    }
    if (localMatch.allowed_sections !== cu.allowed_sections && cu.allowed_sections !== null) {
      return true;
    }
    if (localMatch.role !== cu.role && cu.role === 'admin') return true;
    return false;
  });
  const missingFeatures = cloudVault.features.filter((cf) => !localFeatureIds.has(cf.id));
  const isFreshContainer = (localVault.users || []).length <= 1 && cloudVault.users.length > 0;

  let restoredUsers = 0;
  let restoredFeatures = 0;
  let addedUserNames: string[] = [];

  if (usersToImport.length > 0 || missingFeatures.length > 0 || isFreshContainer) {
    const importRes = await apiFetchFn('/api/admin/vault/import', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        vault: {
          users: isFreshContainer ? cloudVault.users : usersToImport,
          features: isFreshContainer ? cloudVault.features : missingFeatures,
          siteSettings: isFreshContainer && cloudVault.siteSettings ? cloudVault.siteSettings : undefined,
        },
      }),
    });
    if (importRes.ok) {
      const impData = await safeReadJson<{
        restoredUsers?: number;
        restoredFeatures?: number;
        addedUserNames?: string[];
      }>(importRes);
      restoredUsers = impData.restoredUsers || 0;
      restoredFeatures = impData.restoredFeatures || 0;
      addedUserNames = Array.isArray(impData.addedUserNames) ? impData.addedUserNames : [];
    }
  }

  // 2. Push ONLY diffed docs (new or genuinely changed) when pushChangesBack is enabled
  let pushedUsers = (localVault.users || []).length;
  if (pushChangesBack && !isFirestoreQuotaPaused()) {
    const mergedVault =
      restoredUsers > 0 || restoredFeatures > 0
        ? await apiFetchFn('/api/admin/vault/export').then(async (r) =>
            r.ok ? (await safeReadJson<{vault: VaultExportEnvelope}>(r)).vault : localVault
          )
        : localVault;
    const pushStats = await pushVaultToFirestore(mergedVault, cloudVault);
    pushedUsers = pushStats.pushedUsers;
  }

  return {synced: true, restoredUsers, restoredFeatures, pushedUsers, addedUserNames};
}

export async function submitSignupRequestToFirestore(input: {
  uid: string;
  email: string;
  name: string;
  username?: string;
}): Promise<void> {
  if (isFirestoreQuotaPaused()) return;
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const uid = sanitizeId(currentUser.uid || input.uid, 'req');
  const requestId = uid;
  const path = `eha_signup_requests/${requestId}`;
  const exactTokenEmail = String(currentUser.email || input.email || '').trim().slice(0, 254);
  if (!exactTokenEmail) return;

  try {
    const existingSnap = await getDocs(
      query(collection(db, 'eha_signup_requests'), where('uid', '==', currentUser.uid))
    );
    if (!existingSnap.empty) {
      return;
    }

    const cleanName = String(input.name || exactTokenEmail.split('@')[0] || 'مستخدم جديد')
      .trim()
      .slice(0, 160);
    const cleanUsername = String(input.username || '')
      .trim()
      .replace(/\s+/g, '')
      .slice(0, 80);

    const payload: Record<string, unknown> = {
      requestId,
      uid: currentUser.uid,
      email: exactTokenEmail,
      name: cleanName || 'مستخدم جديد',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanUsername) {
      payload.username = cleanUsername;
    }

    await setDoc(doc(db, 'eha_signup_requests', requestId), payload);
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncSignupRequestsFromFirestore(
  apiFetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
): Promise<{imported: number; addedUserNames: string[]}> {
  if (!isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) {
    return {imported: 0, addedUserNames: []};
  }

  let requests: Array<{
    docId: string;
    email: string;
    username?: string | null;
    name: string;
    status: string;
    createdAt?: string;
  }> = [];

  try {
    const snap = await getDocs(collection(db, 'eha_signup_requests'));
    requests = snap.docs
      .map((d) => {
        const data = d.data();
        const rawCreated = data.createdAt as {toDate?: () => Date} | undefined;
        const createdIso =
          rawCreated && typeof rawCreated.toDate === 'function'
            ? rawCreated.toDate().toISOString()
            : undefined;
        return {
          docId: d.id,
          email: String(data.email || ''),
          username: typeof data.username === 'string' ? data.username : null,
          name: String(data.name || ''),
          status: String(data.status || 'pending'),
          createdAt: createdIso,
        };
      })
      .filter((r) => r.email && r.status === 'pending');
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      return {imported: 0, addedUserNames: []};
    }
    handleFirestoreError(err, OperationType.LIST, 'eha_signup_requests');
  }

  if (requests.length === 0) return {imported: 0, addedUserNames: []};

  const res = await apiFetchFn('/api/admin/sync-signup-requests', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({requests}),
  });
  if (!res.ok) return {imported: 0, addedUserNames: []};
  const data = await safeReadJson<{imported?: number}>(res, {});
  const imported = Number(data.imported || 0);
  const addedUserNames = imported > 0 ? requests.map((r) => r.name || r.email).slice(0, imported) : [];
  return {imported, addedUserNames};
}

async function reconcileResolvedSignupRequests(
  vaultUsers: VaultUserPayload[]
): Promise<void> {
  if (!isFirebaseAdminSignedIn() || vaultUsers.length === 0 || isFirestoreQuotaPaused()) return;
  try {
    const statusByEmail = new Map<string, 'approved' | 'rejected'>();
    for (const u of vaultUsers) {
      if (u.approval_status === 'approved' || u.approval_status === 'rejected') {
        statusByEmail.set(u.email.toLowerCase(), u.approval_status);
      }
    }
    if (statusByEmail.size === 0) return;
    const snap = await getDocs(collection(db, 'eha_signup_requests'));
    for (const d of snap.docs) {
      const data = d.data();
      if (data.status !== 'pending') continue;
      const resolved = statusByEmail.get(String(data.email || '').toLowerCase());
      if (resolved) {
        await updateDoc(doc(db, 'eha_signup_requests', d.id), {
          status: resolved,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaPaused();
        });
      }
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreQuotaPaused();
  }
}

export interface PeerAndCloudSyncStats {
  synced: boolean;
  firebaseConnected: boolean;
  quotaPaused: boolean;
  peerSynced: boolean;
  importedFromPeer: number;
  importedRequests: number;
  restoredUsers: number;
  pushedUsers: number;
  addedUserNames: string[];
}

let inFlightPeerCloudSync: Promise<PeerAndCloudSyncStats> | null = null;

export async function syncWithPeerAndCloud(
  apiFetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  options?: {forceFirestoreSync?: boolean; pushToCloud?: boolean}
): Promise<PeerAndCloudSyncStats> {
  if (inFlightPeerCloudSync) return inFlightPeerCloudSync;

  inFlightPeerCloudSync = (async () => {
    let peerSynced = false;
    let importedFromPeer = 0;
    let importedRequests = 0;
    let restoredUsers = 0;
    let pushedUsers = 0;
    const firebaseConnected = isFirebaseAdminSignedIn() && Boolean(auth.currentUser);
    const addedSet = new Set<string>();
    const forceCloud = Boolean(options?.forceFirestoreSync);
    const pushToCloud = Boolean(options?.pushToCloud) && !isFirestoreQuotaPaused();

    // Step 1: Always execute server-to-server HMAC peer sync (uses 0 Firestore quota!)
    try {
      const peerRes = await apiFetchFn('/api/admin/sync-peer', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({}),
      });
      if (peerRes.ok) {
        const peerData = await safeReadJson<{
          reachable?: boolean;
          importedUsers?: number;
          addedUserNames?: string[];
        }>(peerRes, {});
        peerSynced = Boolean(peerData.reachable);
        importedFromPeer = Number(peerData.importedUsers || 0);
        if (Array.isArray(peerData.addedUserNames)) {
          peerData.addedUserNames.forEach((n) => {
            if (n && typeof n === 'string') addedSet.add(n);
          });
        }
      }
    } catch {
      // peer unreachable or standalone host
    }

    // Step 2: Pull from Firestore (read-only automatically; only write when explicit pushToCloud=true and quota is open)
    const now = Date.now();
    const shouldRunFirestoreRead =
      firebaseConnected &&
      (forceCloud || now - lastAutoFirestoreSyncAt >= 60_000);

    if (shouldRunFirestoreRead) {
      lastAutoFirestoreSyncAt = now;
      try {
        const reqStats = await syncSignupRequestsFromFirestore(apiFetchFn);
        importedRequests = reqStats.imported;
        reqStats.addedUserNames.forEach((n) => {
          if (n) addedSet.add(n);
        });
      } catch {
        // ignore non-fatal
      }

      try {
        const vaultStats = await syncVaultBidirectionally(apiFetchFn, {
          pushChangesBack: pushToCloud,
        });
        restoredUsers = vaultStats.restoredUsers;
        pushedUsers = vaultStats.pushedUsers;
        vaultStats.addedUserNames.forEach((n) => {
          if (n) addedSet.add(n);
        });
      } catch {
        // ignore non-fatal
      }

      if (pushToCloud && (importedRequests > 0 || restoredUsers > 0)) {
        try {
          const exportRes = await apiFetchFn('/api/admin/vault/export');
          if (exportRes.ok) {
            const exportData = await safeReadJson<{vault?: VaultExportEnvelope}>(exportRes, {});
            if (exportData.vault?.users) {
              await reconcileResolvedSignupRequests(exportData.vault.users);
            }
          }
        } catch {
          // non-fatal
        }
      }
    }

    await saveAdminVaultMirror(apiFetchFn);
    const addedUserNames = Array.from(addedSet);

    if (
      (importedFromPeer > 0 || importedRequests > 0 || restoredUsers > 0 || addedUserNames.length > 0) &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(
        new CustomEvent('eha:vault-synced', {detail: {addedUserNames}})
      );
    }

    return {
      synced: peerSynced || (firebaseConnected && !isFirestoreQuotaPaused()),
      firebaseConnected,
      quotaPaused: isFirestoreQuotaPaused(),
      peerSynced,
      importedFromPeer,
      importedRequests,
      restoredUsers,
      pushedUsers,
      addedUserNames,
    };
  })().finally(() => {
    inFlightPeerCloudSync = null;
  });

  return inFlightPeerCloudSync;
}

export function subscribeToAdminCloudUpdates(
  apiFetchFn: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
  onSyncApplied?: (stats: {
    importedRequests: number;
    restoredUsers: number;
    addedUserNames: string[];
  }) => void
): () => void {
  if (!isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) return () => {};

  let active = true;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastPullAt = 0;

  const scheduleSync = (hasPendingWrites = false) => {
    if (!active || hasPendingWrites || isFirestoreQuotaPaused()) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      if (!active || !isFirebaseAdminSignedIn() || isFirestoreQuotaPaused()) return;
      const now = Date.now();
      if (now - lastPullAt < 5000) return;
      lastPullAt = now;
      try {
        // Pull-only inside snapshot listeners so we NEVER trigger a write->onSnapshot->write feedback loop!
        const reqStats = await syncSignupRequestsFromFirestore(apiFetchFn);
        const vaultStats = await syncVaultBidirectionally(apiFetchFn, {
          pushChangesBack: false,
        });
        const addedSet = new Set<string>([
          ...reqStats.addedUserNames,
          ...vaultStats.addedUserNames,
        ]);
        const addedUserNames = Array.from(addedSet);
        if (
          reqStats.imported > 0 ||
          vaultStats.restoredUsers > 0 ||
          vaultStats.restoredFeatures > 0 ||
          addedUserNames.length > 0
        ) {
          await saveAdminVaultMirror(apiFetchFn);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('eha:vault-synced', {detail: {addedUserNames}})
            );
          }
          onSyncApplied?.({
            importedRequests: reqStats.imported,
            restoredUsers: vaultStats.restoredUsers,
            addedUserNames,
          });
        }
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          markFirestoreQuotaPaused();
        }
      }
    }, 1500);
  };

  const cleanup = () => {
    active = false;
    if (debounceTimer) clearTimeout(debounceTimer);
    unsubReqs();
    unsubUsers();
    unsubFeatures();
    unsubSettings();
  };

  const handleListenerError = (err: unknown, op: OperationType, path: string) => {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaPaused();
      cleanup();
      return;
    }
    try {
      handleFirestoreError(err, op, path);
    } catch {
      // logged via handleFirestoreError
    }
  };

  const unsubReqs = onSnapshot(
    collection(db, 'eha_signup_requests'),
    (snap) => {
      scheduleSync(snap.metadata.hasPendingWrites);
    },
    (err) => handleListenerError(err, OperationType.LIST, 'eha_signup_requests')
  );

  const unsubUsers = onSnapshot(
    collection(db, 'eha_vault_users'),
    (snap) => {
      scheduleSync(snap.metadata.hasPendingWrites);
    },
    (err) => handleListenerError(err, OperationType.LIST, 'eha_vault_users')
  );

  const unsubFeatures = onSnapshot(
    collection(db, 'eha_vault_features'),
    (snap) => {
      scheduleSync(snap.metadata.hasPendingWrites);
    },
    (err) => handleListenerError(err, OperationType.LIST, 'eha_vault_features')
  );

  const unsubSettings = onSnapshot(
    doc(db, 'eha_vault_settings', 'global'),
    (snap) => {
      scheduleSync(snap.metadata.hasPendingWrites);
    },
    (err) => handleListenerError(err, OperationType.GET, 'eha_vault_settings/global')
  );

  return cleanup;
}

