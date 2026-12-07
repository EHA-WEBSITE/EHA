import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import {and, asc, desc, eq, inArray, ne, or} from 'drizzle-orm';
import {db} from '../src/db/index.ts';
import {
  backgroundJobs,
  customAdhkar,
  customFeatures,
  ehaDItems,
  meetingMessages,
  meetingRooms,
  quranBookmarks,
  quranProgress,
  sharedLectures,
  siteSettings as siteSettingsTable,
  studyPomodoroStats,
  studySchedule,
  studyScheduleImages,
  studyTasks,
  userActivityLogs,
  users,
} from '../src/db/schema.ts';

export type UserRole = 'admin' | 'user';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface PublicUser {
  id: string;
  email: string;
  username: string | null;
  name: string;
  bio?: string | null;
  specialty?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  createdAt: string;
  subscriptionMonths: number | null;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  allowedSections: string[] | null;
  allowHideBranding?: boolean;
  lastActiveAt: string | null;
}

export interface SiteSettings {
  announcementBanner: string;
  requireManualApproval: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  disabledBuiltInSections: string[];
  siteTagline: string;
}

export interface CustomFeatureRecord {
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

export interface UserActivityEntry {
  id: string;
  userId: string;
  actionKey: string;
  actionLabel: string;
  detail: string | null;
  createdAt: string;
}

export interface UsageSummaryItem {
  actionKey: string;
  actionLabel: string;
  count: number;
}

export interface AdminUserRecord extends PublicUser {
  passcode: string | null;
  totalActions: number;
  usageBreakdown: UsageSummaryItem[];
  recentActivities: UserActivityEntry[];
}

export interface EhaDItemRecord {
  id: string;
  departmentId: string;
  title: string;
  originalName: string;
  mimeType: string;
  kind: 'image' | 'document';
  sizeBytes: number;
  storedFilename: string;
  uploadedByEmail: string;
  createdAt: string;
}

export interface BackupUserRow {
  id: string;
  email: string;
  username: string | null;
  name: string;
  bio?: string | null;
  specialty?: string | null;
  avatar_url?: string | null;
  role: UserRole;
  password_hash: string;
  passcode_enc: string | null;
  recovery_code_hash?: string | null;
  subscription_months: number | null;
  subscription_started_at: string | null;
  subscription_expires_at: string | null;
  is_active: number;
  deleted_at?: string | null;
  approval_status?: string | null;
  allowed_sections?: string | null;
  allow_hide_branding?: number | null;
  last_active_at: string | null;
  created_at: string;
}

const DATA_ROOT = process.env.EHA_DATA_DIR
  ? path.resolve(process.env.EHA_DATA_DIR)
  : path.resolve(process.cwd(), 'eha-data');
const UPLOADS_ROOT = path.resolve(DATA_ROOT, 'uploads');
const LEGACY_DB_PATH = path.resolve(DATA_ROOT, 'eha.db');
const USERS_BACKUP_PATH = path.resolve(DATA_ROOT, 'users-backup.json');
const SECRET_PATH = path.resolve(DATA_ROOT, '.hmac-secret');
const SERVER_BOOT_ISO = new Date().toISOString();

let cachedHmacSecret: string | null = null;
let cachedPortableKeySeed: string | null = null;
let legacySeedDone = false;
let legacySeedPromise: Promise<void> | null = null;

function ensureUploadDirsSync() {
  fsSync.mkdirSync(DATA_ROOT, {recursive: true});
  fsSync.mkdirSync(UPLOADS_ROOT, {recursive: true});
}

function getPortableCipherSeed(): string {
  if (cachedPortableKeySeed) return cachedPortableKeySeed;
  let projectPart = 'eternal-vector-3c70r:ai-studio-787ca8fc-7b23-4fc0-88cd-e60aeb9e7a44';
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fsSync.existsSync(cfgPath)) {
      const parsed = JSON.parse(fsSync.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (parsed?.projectId) {
        projectPart = `${parsed.projectId}:${parsed.firestoreDatabaseId || 'default'}`;
      }
    }
  } catch {
    // fallback to built-in project identifiers
  }
  cachedPortableKeySeed = `${projectPart}:eha-cross-container-vault-2026`;
  return cachedPortableKeySeed;
}

function getDeterministicHmacSecret(): string {
  return crypto
    .createHash('sha256')
    .update(`${getPortableCipherSeed()}:hmac-session-key`)
    .digest('hex');
}

export function getPeerSyncSecret(): string {
  return crypto
    .createHash('sha256')
    .update(`${getPortableCipherSeed()}:eha-peer-sync-v1`)
    .digest('hex');
}

function getHmacSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  if (cachedHmacSecret) return cachedHmacSecret;
  ensureUploadDirsSync();
  if (fsSync.existsSync(SECRET_PATH)) {
    const existing = fsSync.readFileSync(SECRET_PATH, 'utf8').trim();
    if (existing.length >= 32) {
      cachedHmacSecret = existing;
      return existing;
    }
  }
  const deterministicFallback = getDeterministicHmacSecret();
  try {
    fsSync.writeFileSync(SECRET_PATH, deterministicFallback, {mode: 0o600});
  } catch {
    // non-fatal
  }
  cachedHmacSecret = deterministicFallback;
  return deterministicFallback;
}

function getPasscodeCipherKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`${getHmacSecret()}:eha-subscriber-passcode-v1`)
    .digest();
}

function getPortablePasscodeCipherKey(): Buffer {
  const baseSecret =
    process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16
      ? process.env.AUTH_SECRET
      : getPortableCipherSeed();
  return crypto
    .createHash('sha256')
    .update(`${baseSecret}:eha-subscriber-passcode-v2`)
    .digest();
}

export function encryptSubscriberPasscode(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getPortablePasscodeCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v2:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSubscriberPasscode(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const parts = stored.split(':');
  if (parts.length !== 4) return null;
  const version = parts[0];
  if (version !== 'v1' && version !== 'v2') return null;

  const tryDecryptWithKey = (key: Buffer): string | null => {
    try {
      const iv = Buffer.from(parts[1], 'base64');
      const tag = Buffer.from(parts[2], 'base64');
      const ciphertext = Buffer.from(parts[3], 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  };

  if (version === 'v2') {
    return tryDecryptWithKey(getPortablePasscodeCipherKey()) ?? tryDecryptWithKey(getPasscodeCipherKey());
  }
  return tryDecryptWithKey(getPasscodeCipherKey()) ?? tryDecryptWithKey(getPortablePasscodeCipherKey());
}

function addMonthsIso(baseDate: Date, months: number): string {
  const d = new Date(baseDate.getTime());
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

export function stripInvisibleChars(raw: string): string {
  return raw
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '');
}

export function normalizeDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizePasscodeInput(raw: string): string {
  return normalizeDigits(stripInvisibleChars(raw).replace(/[\r\n]+/g, '')).trim();
}

export function normalizeEmail(raw: string): string {
  return normalizeDigits(stripInvisibleChars(raw))
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function normalizeUsername(raw: string): string {
  return normalizeDigits(stripInvisibleChars(raw))
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/\s+/g, '_');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexDigest, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

type DbUserRow = typeof users.$inferSelect;

function parseAllowedSections(raw: string | null | undefined): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    }
  } catch {
    // ignore invalid json
  }
  return null;
}

function mapUserRowToPublic(r: DbUserRow): PublicUser {
  const approvalStatus: ApprovalStatus =
    r.approvalStatus === 'pending' || r.approvalStatus === 'rejected'
      ? r.approvalStatus
      : 'approved';
  return {
    id: r.id,
    email: r.email,
    username: r.username ?? null,
    name: r.name,
    bio: r.bio ?? null,
    specialty: r.specialty ?? null,
    avatarUrl: r.avatarUrl ?? null,
    role: r.role === 'admin' ? 'admin' : 'user',
    createdAt: r.createdAt,
    subscriptionMonths: r.subscriptionMonths ?? null,
    subscriptionStartedAt: r.subscriptionStartedAt ?? null,
    subscriptionExpiresAt: r.subscriptionExpiresAt ?? null,
    isActive: r.isActive !== 0,
    approvalStatus,
    allowedSections: parseAllowedSections(r.allowedSections),
    allowHideBranding: r.role === 'admin' || Number(r.allowHideBranding || 0) === 1,
    lastActiveAt: r.lastActiveAt ?? null,
  };
}

export function isUserSubscriptionValid(user: PublicUser): {
  valid: boolean;
  reason?: 'ACCOUNT_DISABLED' | 'SUBSCRIPTION_EXPIRED' | 'PENDING_APPROVAL' | 'ACCOUNT_REJECTED';
} {
  if (user.role === 'admin') return {valid: true};
  if (user.approvalStatus === 'pending') return {valid: false, reason: 'PENDING_APPROVAL'};
  if (user.approvalStatus === 'rejected') return {valid: false, reason: 'ACCOUNT_REJECTED'};
  if (!user.isActive) return {valid: false, reason: 'ACCOUNT_DISABLED'};
  if (user.subscriptionExpiresAt) {
    const expMs = Date.parse(user.subscriptionExpiresAt);
    if (!Number.isNaN(expMs) && Date.now() > expMs) {
      return {valid: false, reason: 'SUBSCRIPTION_EXPIRED'};
    }
  }
  return {valid: true};
}

export interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export function signAuthToken(user: PublicUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const secrets = Array.from(new Set([getHmacSecret(), getDeterministicHmacSecret()]));
  const sigBuf = Buffer.from(sig);
  const sigValid = secrets.some((sec) => {
    const expectedSig = crypto
      .createHmac('sha256', sec)
      .update(payloadB64)
      .digest('base64url');
    const expBuf = Buffer.from(expectedSig);
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  });
  if (!sigValid) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed?.sub || !parsed?.email || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface MediaTokenPayload {
  sub: string;
  resId: string;
  exp: number;
}

export function signMediaToken(userId: string, resourceId: string, ttlMs = 1000 * 60 * 30): string {
  const payload: MediaTokenPayload = {
    sub: userId,
    resId: resourceId,
    exp: Date.now() + ttlMs,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(`media:${payloadB64}`)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyMediaToken(token: string, expectedResourceId: string): MediaTokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(`media:${payloadB64}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as MediaTokenPayload;
    if (!parsed?.sub || parsed?.resId !== expectedResourceId || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getDefaultAdminEmailHint(): string {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  if (envEmail) return envEmail;
  return 'issa.hesham20@gmail.com';
}

// One-time lazy import from any pre-existing local SQLite/JSON backup into PostgreSQL
async function ensureLegacySeeded(): Promise<void> {
  if (legacySeedDone) return;
  if (legacySeedPromise) return legacySeedPromise;

  legacySeedPromise = (async () => {
    try {
      const existingUsers = await db.select({id: users.id}).from(users).limit(1);
      if (existingUsers.length > 0) {
        legacySeedDone = true;
        return;
      }

      const seedUsers = new Map<string, BackupUserRow>();
      let seedSettings: {key: string; valueJson: string; updatedAt: string} | null = null;
      let seedFeatures: Array<{
        id: string;
        slug: string;
        title_ar: string;
        title_en: string;
        description: string;
        section_url: string;
        icon_name: string;
        created_by: string;
        created_at: string;
      }> = [];
      let seedLogs: Array<{
        id: string;
        user_id: string;
        action_key: string;
        action_label: string;
        detail: string | null;
        created_at: string;
      }> = [];

      if (fsSync.existsSync(LEGACY_DB_PATH)) {
        try {
          const {DatabaseSync} = await import('node:sqlite');
          const sqliteDb = new DatabaseSync(LEGACY_DB_PATH, {readOnly: true});
          const rawUsers = sqliteDb
            .prepare(
              `SELECT id, email, username, name, bio, specialty, avatar_url, role, password_hash, passcode_enc,
                      recovery_code_hash, subscription_months, subscription_started_at,
                      subscription_expires_at, is_active, deleted_at, approval_status, allowed_sections,
                      last_active_at, created_at FROM users`
            )
            .all() as unknown as BackupUserRow[];
          for (const u of rawUsers) {
            if (u?.id && u?.email && u?.password_hash) {
              seedUsers.set(u.id, u);
            }
          }
          const sRow = sqliteDb
            .prepare('SELECT key, value_json, updated_at FROM site_settings WHERE key = ?')
            .get('global') as {key: string; value_json: string; updated_at: string} | undefined;
          if (sRow?.value_json) {
            seedSettings = {
              key: sRow.key,
              valueJson: sRow.value_json,
              updatedAt: sRow.updated_at || new Date().toISOString(),
            };
          }
          seedFeatures = sqliteDb
            .prepare(
              'SELECT id, slug, title_ar, title_en, description, section_url, icon_name, created_by, created_at FROM custom_features'
            )
            .all() as typeof seedFeatures;
          seedLogs = sqliteDb
            .prepare(
              'SELECT id, user_id, action_key, action_label, detail, created_at FROM user_activity_logs'
            )
            .all() as typeof seedLogs;
          sqliteDb.close();
        } catch {
          // non-fatal sqlite read error
        }
      }

      if (fsSync.existsSync(USERS_BACKUP_PATH)) {
        try {
          const raw = fsSync.readFileSync(USERS_BACKUP_PATH, 'utf8');
          const parsed = JSON.parse(raw) as {users?: BackupUserRow[]};
          if (Array.isArray(parsed?.users)) {
            for (const u of parsed.users) {
              if (u?.id && u?.email && u?.password_hash && !seedUsers.has(u.id)) {
                seedUsers.set(u.id, u);
              }
            }
          }
        } catch {
          // ignore
        }
      }

      for (const u of seedUsers.values()) {
        const cleanEmail = normalizeEmail(u.email);
        const cleanUsername = u.username ? normalizeUsername(u.username) : null;
        await db
          .insert(users)
          .values({
            id: u.id,
            email: cleanEmail,
            username: cleanUsername,
            name: u.name || cleanUsername || cleanEmail,
            bio: u.bio ?? null,
            specialty: u.specialty ?? null,
            avatarUrl: u.avatar_url ?? null,
            role: u.role === 'admin' ? 'admin' : 'user',
            passwordHash: u.password_hash,
            passcodeEnc: u.passcode_enc ?? null,
            recoveryCodeHash: u.recovery_code_hash ?? null,
            subscriptionMonths: u.subscription_months ?? null,
            subscriptionStartedAt: u.subscription_started_at ?? null,
            subscriptionExpiresAt: u.subscription_expires_at ?? null,
            isActive: u.is_active === 0 ? 0 : 1,
            deletedAt: u.deleted_at ?? null,
            approvalStatus:
              u.approval_status === 'pending' || u.approval_status === 'rejected'
                ? u.approval_status
                : 'approved',
            allowedSections: u.allowed_sections ?? null,
            lastActiveAt: u.last_active_at ?? null,
            createdAt: u.created_at || new Date().toISOString(),
          })
          .onConflictDoNothing();
      }

      if (seedSettings) {
        await db
          .insert(siteSettingsTable)
          .values(seedSettings)
          .onConflictDoNothing();
      }

      for (const f of seedFeatures) {
        await db
          .insert(customFeatures)
          .values({
            id: f.id,
            slug: f.slug,
            titleAr: f.title_ar,
            titleEn: f.title_en,
            description: f.description,
            sectionUrl: f.section_url,
            iconName: f.icon_name || 'Sparkles',
            createdBy: f.created_by,
            createdAt: f.created_at,
          })
          .onConflictDoNothing();
      }

      for (const l of seedLogs) {
        await db
          .insert(userActivityLogs)
          .values({
            id: l.id,
            userId: l.user_id,
            actionKey: l.action_key,
            actionLabel: l.action_label,
            detail: l.detail ?? null,
            createdAt: l.created_at,
          })
          .onConflictDoNothing();
      }

      legacySeedDone = true;
    } catch (error) {
      console.error('Database seed check failed:', error);
    } finally {
      legacySeedPromise = null;
    }
  })();

  return legacySeedPromise;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await ensureLegacySeeded();
      await db.select({id: users.id}).from(users).limit(1);
      return true;
    } catch (error) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      console.error('Database health query failed:', error);
      return false;
    }
  }
  return false;
}

export async function findUserById(userId: string): Promise<PublicUser | null> {
  try {
    await ensureLegacySeeded();
    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return rows[0] ? mapUserRowToPublic(rows[0]) : null;
  } catch (error) {
    console.error('findUserById failed:', error);
    throw new Error('Database query failed.', {cause: error});
  }
}

export async function findUserByEmail(emailRaw: string): Promise<PublicUser | null> {
  try {
    await ensureLegacySeeded();
    const email = normalizeEmail(emailRaw);
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return rows[0] ? mapUserRowToPublic(rows[0]) : null;
  } catch (error) {
    console.error('findUserByEmail failed:', error);
    throw new Error('Database query failed.', {cause: error});
  }
}

export async function hasAdminConfigured(): Promise<boolean> {
  try {
    await ensureLegacySeeded();
    const rows = await db
      .select({id: users.id})
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);
    if (rows.length > 0) return true;
    return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 3);
  } catch (error) {
    console.error('hasAdminConfigured failed:', error);
    throw new Error('Database query failed.', {cause: error});
  }
}

export async function claimInitialAdmin(
  emailRaw: string,
  password: string,
  nameRaw?: string
): Promise<PublicUser> {
  await ensureLegacySeeded();
  const existing = await db
    .select({id: users.id})
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1);
  if (existing.length > 0) {
    throw new Error('ALREADY_CLAIMED');
  }

  const email = normalizeEmail(emailRaw);
  if (!isValidEmail(email)) throw new Error('INVALID_EMAIL');

  const designatedAdminEmail = getDefaultAdminEmailHint().toLowerCase();
  if (email !== designatedAdminEmail) throw new Error('ADMIN_EMAIL_MISMATCH');
  if (!password || password.length < 3 || password.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }

  const id = crypto.randomUUID();
  const name = (nameRaw || 'المدير العام — EHA').trim();
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(password);

  await db.insert(users).values({
    id,
    email,
    username: 'admin',
    name,
    role: 'admin',
    passwordHash,
    isActive: 1,
    approvalStatus: 'approved',
    createdAt,
  });

  return {
    id,
    email,
    username: 'admin',
    name,
    role: 'admin',
    createdAt,
    subscriptionMonths: null,
    subscriptionStartedAt: null,
    subscriptionExpiresAt: null,
    isActive: true,
    approvalStatus: 'approved',
    allowedSections: null,
    allowHideBranding: true,
    lastActiveAt: null,
  };
}

export async function authenticateUser(
  identifierRaw: string,
  password: string
): Promise<
  | {user: PublicUser}
  | {error: 'INVALID_CREDENTIALS' | 'ACCOUNT_DISABLED' | 'SUBSCRIPTION_EXPIRED' | 'PENDING_APPROVAL' | 'ACCOUNT_REJECTED'}
> {
  await ensureLegacySeeded();
  const strippedIdentifier = normalizeDigits(stripInvisibleChars(identifierRaw))
    .trim()
    .replace(/^(?:اليوزر|اسم المستخدم|البريد|username|user|email)\s*[:：]\s*/i, '')
    .trim()
    .replace(/^@+/, '');
  const identifier = strippedIdentifier.replace(/\s+/g, '').toLowerCase();
  if (!identifier || !password) return {error: 'INVALID_CREDENTIALS'};

  const cleanPass = stripInvisibleChars(password).replace(/[\r\n]+/g, '').trim();
  const asciiDigitsPass = normalizeDigits(cleanPass);
  const passwordCandidates = Array.from(
    new Set([password, cleanPass, asciiDigitsPass].filter((p) => p.length > 0))
  );

  const envAdminEmail = normalizeEmail(process.env.ADMIN_EMAIL || 'issa.hesham20@gmail.com');
  const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
  if (
    envAdminPass &&
    identifier === envAdminEmail &&
    passwordCandidates.some((cand) => timingSafeEqualStrings(cand, envAdminPass))
  ) {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.email, identifier))
      .limit(1);
    if (existingRows[0]) {
      return {user: mapUserRowToPublic(existingRows[0])};
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const name = 'المدير العام — EHA';
    const hashed = hashPassword(asciiDigitsPass || password);
    await db
      .insert(users)
      .values({
        id,
        email: identifier,
        username: 'admin',
        name,
        role: 'admin',
        passwordHash: hashed,
        isActive: 1,
        approvalStatus: 'approved',
        createdAt,
      })
      .onConflictDoNothing();

    const createdRows = await db.select().from(users).where(eq(users.email, identifier)).limit(1);
    if (createdRows[0]) {
      return {user: mapUserRowToPublic(createdRows[0])};
    }
  }

  const normalizedUser = normalizeUsername(strippedIdentifier);
  const candidateRows = await db
    .select()
    .from(users)
    .where(or(eq(users.email, identifier), eq(users.username, normalizedUser)))
    .limit(1);

  let row: DbUserRow | undefined = candidateRows[0];

  // Safe fallback: if user entered their unique display name instead of username/email
  if (!row && strippedIdentifier && !strippedIdentifier.includes('@')) {
    const nameLower = strippedIdentifier.replace(/\s+/g, ' ').trim().toLowerCase();
    const allUsers = await db.select().from(users);
    const nameMatches = allUsers.filter(
      (u) => u.name.replace(/\s+/g, ' ').trim().toLowerCase() === nameLower
    );
    if (nameMatches.length === 1) {
      row = nameMatches[0];
    }
  }

  if (!row || !row.passwordHash) return {error: 'INVALID_CREDENTIALS'};
  const matchedPassword = passwordCandidates.find((cand) =>
    verifyPassword(cand, row!.passwordHash)
  );
  if (!matchedPassword) return {error: 'INVALID_CREDENTIALS'};

  if (row.deletedAt) {
    const delMs = Date.parse(row.deletedAt);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (!Number.isNaN(delMs) && Date.now() - delMs > sevenDaysMs) {
      await db.delete(userActivityLogs).where(eq(userActivityLogs.userId, row.id));
      await db.delete(users).where(eq(users.id, row.id));
      return {error: 'INVALID_CREDENTIALS'};
    } else {
      await db
        .update(users)
        .set({deletedAt: null, isActive: 1})
        .where(eq(users.id, row.id));
      row = {...row, deletedAt: null, isActive: 1};
    }
  } else if (row.isActive === 0 && row.approvalStatus === 'approved') {
    await db
      .update(users)
      .set({isActive: 1, deletedAt: null})
      .where(eq(users.id, row.id));
    row = {...row, isActive: 1, deletedAt: null};
  }

  if (row.role === 'user' && (!row.passcodeEnc || !row.passcodeEnc.startsWith('v2:'))) {
    try {
      const upgradedEnc = encryptSubscriberPasscode(matchedPassword);
      await db
        .update(users)
        .set({passcodeEnc: upgradedEnc})
        .where(eq(users.id, row.id));
    } catch {
      // non-fatal
    }
  }

  const user = mapUserRowToPublic(row);
  const check = isUserSubscriptionValid(user);
  if (!check.valid) {
    return {error: check.reason || 'SUBSCRIPTION_EXPIRED'};
  }
  return {user};
}

export async function loginWithVerifiedGoogle(input: {
  email: string;
  name?: string;
}): Promise<
  | {user: PublicUser; isNewAccount?: boolean}
  | {
      error:
        | 'INVALID_EMAIL'
        | 'ACCOUNT_DISABLED'
        | 'SUBSCRIPTION_EXPIRED'
        | 'PENDING_APPROVAL'
        | 'ACCOUNT_REJECTED';
      pendingUser?: PublicUser;
    }
> {
  await ensureLegacySeeded();
  const email = normalizeEmail(input.email || '');
  if (!isValidEmail(email)) return {error: 'INVALID_EMAIL'};

  const designatedAdminEmail = getDefaultAdminEmailHint().toLowerCase();
  const isDesignatedAdmin = email === designatedAdminEmail;
  const cleanName = stripInvisibleChars(input.name || '').trim().slice(0, 80) || email.split('@')[0];

  const existingRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let existing = existingRows[0];

  if (existing) {
    if (existing.deletedAt) {
      const delMs = Date.parse(existing.deletedAt);
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      if (!Number.isNaN(delMs) && Date.now() - delMs > sevenDaysMs) {
        await db.delete(userActivityLogs).where(eq(userActivityLogs.userId, existing.id));
        await db.delete(users).where(eq(users.id, existing.id));
        return {error: 'ACCOUNT_DISABLED'};
      } else {
        await db
          .update(users)
          .set({deletedAt: null, isActive: 1})
          .where(eq(users.id, existing.id));
        existing = {...existing, deletedAt: null, isActive: 1};
      }
    } else if (existing.isActive === 0 && existing.approvalStatus === 'approved') {
      await db
        .update(users)
        .set({isActive: 1, deletedAt: null})
        .where(eq(users.id, existing.id));
      existing = {...existing, isActive: 1, deletedAt: null};
    }

    if (isDesignatedAdmin && existing.role !== 'admin') {
      const updatedRows = await db
        .update(users)
        .set({role: 'admin', isActive: 1, approvalStatus: 'approved'})
        .where(eq(users.id, existing.id))
        .returning();
      return {user: mapUserRowToPublic(updatedRows[0] || existing)};
    }

    const user = mapUserRowToPublic(existing);
    if (user.role !== 'admin') {
      const check = isUserSubscriptionValid(user);
      if (!check.valid) {
        return {
          error: check.reason || 'SUBSCRIPTION_EXPIRED',
          pendingUser: check.reason === 'PENDING_APPROVAL' ? user : undefined,
        };
      }
    }
    return {user};
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const baseUsername = normalizeUsername(email.split('@')[0] || 'user')
    .replace(/[^a-z0-9._-]/g, '_')
    .slice(0, 30);
  const takenRows = await db
    .select({id: users.id})
    .from(users)
    .where(eq(users.username, baseUsername))
    .limit(1);
  const username = takenRows.length > 0
    ? `${baseUsername}_${crypto.randomBytes(2).toString('hex')}`
    : isDesignatedAdmin
    ? 'admin'
    : baseUsername;
  const randomSecret = crypto.randomBytes(24).toString('hex');
  const passwordHash = hashPassword(randomSecret);
  const settings = await getSiteSettings();
  const approvalStatus: ApprovalStatus = isDesignatedAdmin
    ? 'approved'
    : settings.requireManualApproval
    ? 'pending'
    : 'approved';

  const inserted = await db
    .insert(users)
    .values({
      id,
      email,
      username,
      name: isDesignatedAdmin ? cleanName || 'المدير العام — EHA' : cleanName,
      role: isDesignatedAdmin ? 'admin' : 'user',
      passwordHash,
      isActive: 1,
      approvalStatus,
      createdAt,
    })
    .onConflictDoNothing()
    .returning();

  const row =
    inserted[0] ||
    (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  const createdUser = mapUserRowToPublic(row);
  if (approvalStatus !== 'approved') {
    return {error: 'PENDING_APPROVAL', pendingUser: createdUser};
  }
  return {user: createdUser, isNewAccount: true};
}

function generateRecoveryCodeString(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  return `EHA-${part(4)}-${part(4)}`;
}

export async function registerPublicUser(input: {
  email: string;
  username: string;
  name: string;
  password: string;
}): Promise<{user: PublicUser; recoveryCode: string}> {
  await ensureLegacySeeded();
  const email = normalizeEmail(input.email || '');
  let username = normalizeUsername(input.username || '')
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const name = stripInvisibleChars(input.name || '').trim().slice(0, 80);
  const password = normalizePasscodeInput(input.password || '');

  const nameParts = name.split(/\s+/).filter(Boolean);
  const hasLettersInName = /[a-zA-Z\u0600-\u06FF]/.test(name);
  if (
    !name ||
    name.length < 4 ||
    nameParts.length < 2 ||
    !hasLettersInName ||
    nameParts.some((p) => p.length < 2)
  ) {
    throw new Error('INVALID_REAL_NAME');
  }

  if (
    !email ||
    !isValidEmail(email) ||
    email.endsWith('@eha.local') ||
    email.endsWith('@test.com') ||
    email.endsWith('@example.com') ||
    email.endsWith('@fake.com')
  ) {
    throw new Error('INVALID_REAL_EMAIL');
  }
  const emailDomainPart = email.split('@')[1] || '';
  if (!emailDomainPart.includes('.') || (emailDomainPart.split('.').pop() || '').length < 2) {
    throw new Error('INVALID_REAL_EMAIL');
  }

  if (!username || username.length < 4) throw new Error('SHORT_USERNAME');
  if (!/^[a-zA-Z0-9._-]{4,30}$/.test(username)) throw new Error('SHORT_USERNAME');

  if (!password || password.length < 6 || password.length > 128) {
    throw new Error('SIMPLE_PASSWORD');
  }
  const simplePassList = [
    '123456', '1234567', '12345678', '123456789',
    '000000', '111111', '222222', '333333', '444444', '555555', '666666', '777777', '888888', '999999',
    '123123', '654321', 'password', 'qwerty', 'admin123', 'admin000', 'welcome', 'eha1234',
  ];
  if (simplePassList.includes(password.toLowerCase()) || /^([a-zA-Z0-9])\1+$/.test(password)) {
    throw new Error('SIMPLE_PASSWORD');
  }
  const hasLetters = /[a-zA-Z\u0600-\u06FF]/.test(password);
  const hasDigitsOrSymbols = /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  if (!hasLetters || !hasDigitsOrSymbols) {
    throw new Error('SIMPLE_PASSWORD');
  }

  const emailTaken = await db
    .select({id: users.id, approvalStatus: users.approvalStatus})
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (emailTaken[0]) {
    if (emailTaken[0].approvalStatus === 'pending') throw new Error('ALREADY_PENDING');
    throw new Error('EMAIL_TAKEN');
  }

  const userTaken = await db
    .select({id: users.id, approvalStatus: users.approvalStatus})
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (userTaken[0]) {
    if (input.username && input.username.trim()) {
      if (userTaken[0].approvalStatus === 'pending') throw new Error('ALREADY_PENDING');
      throw new Error('USERNAME_TAKEN');
    }
    username = `${username.slice(0, 30)}_${crypto.randomBytes(2).toString('hex')}`;
  }

  const settings = await getSiteSettings();
  const autoApprove = !settings.requireManualApproval;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const recoveryCode = generateRecoveryCodeString();
  const passwordHash = hashPassword(password);
  const recoveryHash = hashPassword(recoveryCode);
  const passcodeEnc = encryptSubscriberPasscode(password);

  const inserted = await db
    .insert(users)
    .values({
      id,
      email,
      username,
      name,
      role: 'user',
      passwordHash,
      passcodeEnc,
      recoveryCodeHash: recoveryHash,
      isActive: autoApprove ? 1 : 0,
      approvalStatus: autoApprove ? 'approved' : 'pending',
      createdAt,
    })
    .returning();

  return {user: mapUserRowToPublic(inserted[0]), recoveryCode};
}

export async function regenerateRecoveryCode(userId: string): Promise<string | null> {
  await ensureLegacySeeded();
  const existing = await db.select({id: users.id}).from(users).where(eq(users.id, userId)).limit(1);
  if (!existing[0]) return null;
  const recoveryCode = generateRecoveryCodeString();
  const recoveryHash = hashPassword(recoveryCode);
  await db.update(users).set({recoveryCodeHash: recoveryHash}).where(eq(users.id, userId));
  return recoveryCode;
}

export async function resetPasswordWithRecoveryCode(input: {
  identifier: string;
  recoveryCode: string;
  newPassword: string;
}): Promise<{user: PublicUser; nextRecoveryCode: string}> {
  await ensureLegacySeeded();
  const identifier = normalizeEmail(input.identifier || '').replace(/^@+/, '');
  const normalizedUser = normalizeUsername(input.identifier || '');
  const code = normalizeDigits(stripInvisibleChars(input.recoveryCode || ''))
    .trim()
    .toUpperCase();
  const newPassword = normalizePasscodeInput(input.newPassword || '');

  if (!identifier || !code) throw new Error('INVALID_RECOVERY');
  if (!newPassword || newPassword.length < 3 || newPassword.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }

  const rows = await db
    .select()
    .from(users)
    .where(or(eq(users.email, identifier), eq(users.username, normalizedUser)))
    .limit(1);
  const row = rows[0];
  if (!row || !row.recoveryCodeHash) throw new Error('INVALID_RECOVERY');
  if (row.isActive === 0) throw new Error('ACCOUNT_DISABLED');
  if (!verifyPassword(code, row.recoveryCodeHash)) throw new Error('INVALID_RECOVERY');

  const nextRecoveryCode = generateRecoveryCodeString();
  const nextRecoveryHash = hashPassword(nextRecoveryCode);
  const newHash = hashPassword(newPassword);
  const newEnc = row.role === 'user' ? encryptSubscriberPasscode(newPassword) : null;

  const updated = await db
    .update(users)
    .set({
      passwordHash: newHash,
      passcodeEnc: newEnc,
      recoveryCodeHash: nextRecoveryHash,
    })
    .where(eq(users.id, row.id))
    .returning();

  return {user: mapUserRowToPublic(updated[0]), nextRecoveryCode};
}

export async function logUserActivity(
  userId: string,
  actionKey: string,
  actionLabel: string,
  detail?: string
): Promise<void> {
  try {
    await ensureLegacySeeded();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const cleanDetail = detail ? detail.trim().slice(0, 160) : null;

    await db.insert(userActivityLogs).values({
      id,
      userId,
      actionKey,
      actionLabel,
      detail: cleanDetail,
      createdAt: now,
    });
    await db.update(users).set({lastActiveAt: now}).where(eq(users.id, userId));

    const olderRows = await db
      .select({id: userActivityLogs.id})
      .from(userActivityLogs)
      .where(eq(userActivityLogs.userId, userId))
      .orderBy(desc(userActivityLogs.createdAt))
      .offset(150);
    if (olderRows.length > 0) {
      await db
        .delete(userActivityLogs)
        .where(inArray(userActivityLogs.id, olderRows.map((r) => r.id)));
    }
  } catch {
    // Non-fatal telemetry write error
  }
}

export async function listUsersWithStats(): Promise<AdminUserRecord[]> {
  try {
    await ensureLegacySeeded();
    const allUsers = await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt));

    allUsers.sort((a, b) => {
      const aPend = a.approvalStatus === 'pending' ? 0 : 1;
      const bPend = b.approvalStatus === 'pending' ? 0 : 1;
      if (aPend !== bPend) return aPend - bPend;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    const allLogs = await db
      .select()
      .from(userActivityLogs)
      .orderBy(desc(userActivityLogs.createdAt));

    const logsByUser = new Map<string, typeof allLogs>();
    for (const log of allLogs) {
      const list = logsByUser.get(log.userId) || [];
      list.push(log);
      logsByUser.set(log.userId, list);
    }

    return allUsers.map((r) => {
      const base = mapUserRowToPublic(r);
      const userLogs = logsByUser.get(r.id) || [];
      const breakdownMap = new Map<string, {actionKey: string; actionLabel: string; count: number}>();
      for (const l of userLogs) {
        const k = `${l.actionKey}::${l.actionLabel}`;
        const existing = breakdownMap.get(k);
        if (existing) {
          existing.count += 1;
        } else {
          breakdownMap.set(k, {actionKey: l.actionKey, actionLabel: l.actionLabel, count: 1});
        }
      }
      const usageBreakdown = Array.from(breakdownMap.values()).sort((a, b) => b.count - a.count);

      return {
        ...base,
        passcode: base.role === 'user' ? decryptSubscriberPasscode(r.passcodeEnc) : null,
        totalActions: userLogs.length,
        usageBreakdown,
        recentActivities: userLogs.slice(0, 30).map((a) => ({
          id: a.id,
          userId: a.userId,
          actionKey: a.actionKey,
          actionLabel: a.actionLabel,
          detail: a.detail ?? null,
          createdAt: a.createdAt,
        })),
      };
    });
  } catch (error) {
    console.error('listUsersWithStats failed:', error);
    throw new Error('Database query failed.', {cause: error});
  }
}

export async function createUserAccount(params: {
  email?: string;
  username?: string;
  name: string;
  password: string;
  role: UserRole;
  subscriptionMonths?: number | null;
}): Promise<AdminUserRecord> {
  await ensureLegacySeeded();
  const rawUsername = params.username ? normalizeUsername(params.username) : '';
  let email = params.email ? normalizeEmail(params.email) : '';
  if (!email && rawUsername) {
    email = `${rawUsername}@eha.local`;
  }
  if (!isValidEmail(email)) throw new Error('INVALID_EMAIL');
  if (rawUsername && !/^[a-z0-9._-]{2,40}$/.test(rawUsername)) {
    throw new Error('INVALID_USERNAME');
  }
  const cleanPassword = normalizePasscodeInput(params.password || '');
  if (!cleanPassword || cleanPassword.length < 3 || cleanPassword.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }

  const username = rawUsername || email.split('@')[0];
  const name = stripInvisibleChars(params.name || '').trim() || username;
  const role: UserRole = params.role === 'admin' ? 'admin' : 'user';
  const id = crypto.randomUUID();
  const now = new Date();
  const createdAt = now.toISOString();
  const hash = hashPassword(cleanPassword);
  const passcodeEnc = role === 'user' ? encryptSubscriberPasscode(cleanPassword) : null;

  const months =
    role === 'admin'
      ? null
      : typeof params.subscriptionMonths === 'number' && params.subscriptionMonths > 0
      ? Math.min(120, Math.round(params.subscriptionMonths))
      : null;

  const subscriptionStartedAt = months ? createdAt : null;
  const subscriptionExpiresAt = months ? addMonthsIso(now, months) : null;

  try {
    await db.insert(users).values({
      id,
      email,
      username,
      name,
      role,
      passwordHash: hash,
      passcodeEnc,
      subscriptionMonths: months,
      subscriptionStartedAt,
      subscriptionExpiresAt,
      isActive: 1,
      approvalStatus: 'approved',
      allowedSections: null,
      lastActiveAt: null,
      createdAt,
    });
  } catch (err) {
    const msg = String((err as Error)?.message || '');
    if (/unique|duplicate/i.test(msg)) {
      throw new Error('UNIQUE_VIOLATION', {cause: err});
    }
    throw err;
  }

  return {
    id,
    email,
    username,
    name,
    role,
    createdAt,
    subscriptionMonths: months,
    subscriptionStartedAt,
    subscriptionExpiresAt,
    isActive: true,
    approvalStatus: 'approved',
    allowedSections: null,
    allowHideBranding: role === 'admin',
    lastActiveAt: null,
    passcode: role === 'user' ? cleanPassword : null,
    totalActions: 0,
    usageBreakdown: [],
    recentActivities: [],
  };
}

export async function countPendingUsers(): Promise<number> {
  await ensureLegacySeeded();
  const rows = await db
    .select({id: users.id})
    .from(users)
    .where(eq(users.approvalStatus, 'pending'));
  return rows.length;
}

export interface PendingUserSummary {
  id: string;
  name: string;
  username: string | null;
  email: string;
  createdAt: string;
}

export async function listPendingUsersSummary(): Promise<{
  count: number;
  latestPending: PendingUserSummary[];
  totalUsersCount: number;
  latestAccountsDigest: string;
}> {
  await ensureLegacySeeded();
  const allUsers = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      approvalStatus: users.approvalStatus,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  const pending = allUsers.filter((u) => u.approvalStatus === 'pending');
  const latestAccountsDigest = allUsers
    .slice(0, 40)
    .map((u) => `${u.id}:${u.approvalStatus}:${u.isActive}`)
    .join('|');

  return {
    count: pending.length,
    latestPending: pending.slice(0, 25).map((r) => ({
      id: r.id,
      name: r.name,
      username: r.username,
      email: r.email,
      createdAt: r.createdAt,
    })),
    totalUsersCount: allUsers.length,
    latestAccountsDigest,
  };
}

export async function approveUserAccount(
  userId: string,
  subscriptionMonths?: number | null
): Promise<AdminUserRecord | null> {
  await ensureLegacySeeded();
  const existing = await db
    .select({id: users.id, role: users.role})
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!existing[0]) return null;

  const now = new Date();
  const months =
    existing[0].role === 'admin'
      ? null
      : typeof subscriptionMonths === 'number' && subscriptionMonths > 0
      ? Math.min(120, Math.round(subscriptionMonths))
      : null;
  const startIso = months ? now.toISOString() : null;
  const expIso = months ? addMonthsIso(now, months) : null;

  await db
    .update(users)
    .set({
      approvalStatus: 'approved',
      isActive: 1,
      deletedAt: null,
      subscriptionMonths: months,
      subscriptionStartedAt: startIso,
      subscriptionExpiresAt: expIso,
    })
    .where(eq(users.id, userId));

  const all = await listUsersWithStats();
  return all.find((u) => u.id === userId) || null;
}

export async function rejectUserAccount(userId: string): Promise<AdminUserRecord | null> {
  await ensureLegacySeeded();
  const updated = await db
    .update(users)
    .set({approvalStatus: 'rejected', isActive: 0})
    .where(eq(users.id, userId))
    .returning({id: users.id});
  if (updated.length === 0) return null;
  const all = await listUsersWithStats();
  return all.find((u) => u.id === userId) || null;
}

export async function updateUserAccount(
  userId: string,
  updates: {
    addMonths?: number;
    setMonths?: number | null;
    isActive?: boolean;
    newPassword?: string;
    name?: string;
    username?: string;
    email?: string;
    role?: UserRole;
    approvalStatus?: ApprovalStatus;
    allowedSections?: string[] | null;
    allowHideBranding?: boolean;
  }
): Promise<AdminUserRecord | null> {
  await ensureLegacySeeded();
  const existingRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const row = existingRows[0];
  if (!row) return null;

  let nextMonths = row.subscriptionMonths;
  let nextStart = row.subscriptionStartedAt;
  let nextExpires = row.subscriptionExpiresAt;
  let nextActive = row.isActive !== 0 ? 1 : 0;
  let nextName = row.name;
  let nextUsername = row.username;
  let nextEmail = row.email;
  let nextRole: UserRole = row.role === 'admin' ? 'admin' : 'user';
  let nextApproval: ApprovalStatus =
    row.approvalStatus === 'pending' || row.approvalStatus === 'rejected'
      ? row.approvalStatus
      : 'approved';
  let nextAllowedSections = row.allowedSections ?? null;
  let nextAllowHideBranding = Number(row.allowHideBranding || 0) === 1 ? 1 : 0;

  if (typeof updates.name === 'string' && updates.name.trim()) {
    nextName = updates.name.trim().slice(0, 80);
  }
  if (typeof updates.username === 'string' && updates.username.trim()) {
    const normalized = normalizeUsername(updates.username);
    if (!/^[a-z0-9._-]{2,40}$/.test(normalized)) throw new Error('INVALID_USERNAME');
    const conflict = await db
      .select({id: users.id})
      .from(users)
      .where(and(eq(users.username, normalized), ne(users.id, userId)))
      .limit(1);
    if (conflict.length > 0) throw new Error('USERNAME_TAKEN');
    nextUsername = normalized;
  }
  if (typeof updates.email === 'string' && updates.email.trim()) {
    const normalizedEmail = normalizeEmail(updates.email);
    if (!isValidEmail(normalizedEmail)) throw new Error('INVALID_EMAIL');
    const conflict = await db
      .select({id: users.id})
      .from(users)
      .where(and(eq(users.email, normalizedEmail), ne(users.id, userId)))
      .limit(1);
    if (conflict.length > 0) throw new Error('EMAIL_TAKEN');
    nextEmail = normalizedEmail;
  }
  if (updates.role === 'admin' || updates.role === 'user') {
    nextRole = updates.role;
  }
  if (
    updates.approvalStatus === 'approved' ||
    updates.approvalStatus === 'pending' ||
    updates.approvalStatus === 'rejected'
  ) {
    nextApproval = updates.approvalStatus;
    if (updates.approvalStatus === 'approved') nextActive = 1;
  }

  if (typeof updates.isActive === 'boolean') {
    nextActive = updates.isActive ? 1 : 0;
  }

  if (updates.allowedSections !== undefined) {
    if (updates.allowedSections === null) {
      nextAllowedSections = null;
    } else if (Array.isArray(updates.allowedSections)) {
      const cleaned = Array.from(
        new Set(
          updates.allowedSections
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
      nextAllowedSections = JSON.stringify(cleaned);
    }
  }
  if (typeof updates.allowHideBranding === 'boolean') {
    nextAllowHideBranding = updates.allowHideBranding ? 1 : 0;
  }

  if (updates.setMonths !== undefined) {
    if (updates.setMonths === null || updates.setMonths <= 0) {
      nextMonths = null;
      nextStart = null;
      nextExpires = null;
    } else {
      const m = Math.min(120, Math.round(updates.setMonths));
      const now = new Date();
      nextMonths = m;
      nextStart = now.toISOString();
      nextExpires = addMonthsIso(now, m);
      nextActive = 1;
    }
  } else if (typeof updates.addMonths === 'number' && updates.addMonths > 0) {
    const addM = Math.min(120, Math.round(updates.addMonths));
    const now = new Date();
    const currentExp = row.subscriptionExpiresAt ? new Date(row.subscriptionExpiresAt) : null;
    const anchor = currentExp && currentExp.getTime() > now.getTime() ? currentExp : now;
    nextMonths = (row.subscriptionMonths || 0) + addM;
    nextStart = row.subscriptionStartedAt || now.toISOString();
    nextExpires = addMonthsIso(anchor, addM);
    nextActive = 1;
  }

  if (typeof updates.newPassword === 'string' && updates.newPassword.length > 0) {
    const cleanNewPass = normalizePasscodeInput(updates.newPassword);
    if (cleanNewPass.length < 3 || cleanNewPass.length > 128) {
      throw new Error('INVALID_PASSWORD');
    }
    const newHash = hashPassword(cleanNewPass);
    const newEnc = nextRole === 'user' ? encryptSubscriberPasscode(cleanNewPass) : null;
    await db
      .update(users)
      .set({
        name: nextName,
        username: nextUsername,
        email: nextEmail,
        role: nextRole,
        approvalStatus: nextApproval,
        passwordHash: newHash,
        passcodeEnc: newEnc,
        subscriptionMonths: nextMonths,
        subscriptionStartedAt: nextStart,
        subscriptionExpiresAt: nextExpires,
        isActive: nextActive,
        allowedSections: nextAllowedSections,
        allowHideBranding: nextAllowHideBranding,
      })
      .where(eq(users.id, userId));
  } else {
    await db
      .update(users)
      .set({
        name: nextName,
        username: nextUsername,
        email: nextEmail,
        role: nextRole,
        approvalStatus: nextApproval,
        subscriptionMonths: nextMonths,
        subscriptionStartedAt: nextStart,
        subscriptionExpiresAt: nextExpires,
        isActive: nextActive,
        allowedSections: nextAllowedSections,
        allowHideBranding: nextAllowHideBranding,
      })
      .where(eq(users.id, userId));
  }

  const all = await listUsersWithStats();
  return all.find((u) => u.id === userId) || null;
}

export async function deleteUserAccount(userId: string): Promise<boolean> {
  await ensureLegacySeeded();
  await db.delete(userActivityLogs).where(eq(userActivityLogs.userId, userId));
  const deleted = await db
    .delete(users)
    .where(eq(users.id, userId))
    .returning({id: users.id});
  return deleted.length > 0;
}

export async function softDeleteUserAccount(userId: string): Promise<boolean> {
  await ensureLegacySeeded();
  const updated = await db
    .update(users)
    .set({deletedAt: new Date().toISOString(), isActive: 0})
    .where(eq(users.id, userId))
    .returning({id: users.id});
  return updated.length > 0;
}

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  announcementBanner: '',
  requireManualApproval: true,
  maintenanceMode: false,
  maintenanceMessage: 'المنصة قيد التحديث السريع حالياً من قِبل الإدارة، نعود خلال لحظات.',
  disabledBuiltInSections: [],
  siteTagline: 'منصة EHA الشاملة للعلوم الطبية وأدوات الإنتاج الذكية',
};

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    await ensureLegacySeeded();
    const rows = await db
      .select({valueJson: siteSettingsTable.valueJson})
      .from(siteSettingsTable)
      .where(eq(siteSettingsTable.key, 'global'))
      .limit(1);
    const row = rows[0];
    if (!row?.valueJson) return {...DEFAULT_SITE_SETTINGS};
    const parsed = JSON.parse(row.valueJson) as Partial<SiteSettings>;
    return {
      announcementBanner:
        typeof parsed.announcementBanner === 'string' ? parsed.announcementBanner : '',
      requireManualApproval:
        typeof parsed.requireManualApproval === 'boolean'
          ? parsed.requireManualApproval
          : true,
      maintenanceMode:
        typeof parsed.maintenanceMode === 'boolean' ? parsed.maintenanceMode : false,
      maintenanceMessage:
        typeof parsed.maintenanceMessage === 'string' && parsed.maintenanceMessage.trim()
          ? parsed.maintenanceMessage
          : DEFAULT_SITE_SETTINGS.maintenanceMessage,
      disabledBuiltInSections: Array.isArray(parsed.disabledBuiltInSections)
        ? parsed.disabledBuiltInSections.filter((s): s is string => typeof s === 'string')
        : [],
      siteTagline:
        typeof parsed.siteTagline === 'string' && parsed.siteTagline.trim()
          ? parsed.siteTagline
          : DEFAULT_SITE_SETTINGS.siteTagline,
    };
  } catch {
    return {...DEFAULT_SITE_SETTINGS};
  }
}

export async function updateSiteSettings(partial: Partial<SiteSettings>): Promise<SiteSettings> {
  await ensureLegacySeeded();
  const current = await getSiteSettings();
  const next: SiteSettings = {
    announcementBanner:
      typeof partial.announcementBanner === 'string'
        ? partial.announcementBanner.trim().slice(0, 400)
        : current.announcementBanner,
    requireManualApproval:
      typeof partial.requireManualApproval === 'boolean'
        ? partial.requireManualApproval
        : current.requireManualApproval,
    maintenanceMode:
      typeof partial.maintenanceMode === 'boolean'
        ? partial.maintenanceMode
        : current.maintenanceMode,
    maintenanceMessage:
      typeof partial.maintenanceMessage === 'string'
        ? partial.maintenanceMessage.trim().slice(0, 400) || DEFAULT_SITE_SETTINGS.maintenanceMessage
        : current.maintenanceMessage,
    disabledBuiltInSections: Array.isArray(partial.disabledBuiltInSections)
      ? Array.from(
          new Set(
            partial.disabledBuiltInSections
              .filter((s): s is string => typeof s === 'string')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        )
      : current.disabledBuiltInSections,
    siteTagline:
      typeof partial.siteTagline === 'string'
        ? partial.siteTagline.trim().slice(0, 200) || DEFAULT_SITE_SETTINGS.siteTagline
        : current.siteTagline,
  };
  const nowIso = new Date().toISOString();
  const nextJson = JSON.stringify(next);
  await db
    .insert(siteSettingsTable)
    .values({key: 'global', valueJson: nextJson, updatedAt: nowIso})
    .onConflictDoUpdate({
      target: siteSettingsTable.key,
      set: {valueJson: nextJson, updatedAt: nowIso},
    });
  return next;
}

export async function exportUsersVault(): Promise<{
  exportedAt: string;
  users: BackupUserRow[];
  features: CustomFeatureRecord[];
  siteSettings: SiteSettings;
}> {
  await ensureLegacySeeded();
  const rawUsers = await db.select().from(users);
  const mappedUsers: BackupUserRow[] = rawUsers.map((u) => ({
    id: u.id,
    email: u.email,
    username: u.username,
    name: u.name,
    bio: u.bio,
    specialty: u.specialty,
    avatar_url: u.avatarUrl,
    role: u.role === 'admin' ? 'admin' : 'user',
    password_hash: u.passwordHash,
    passcode_enc: u.passcodeEnc,
    recovery_code_hash: u.recoveryCodeHash,
    subscription_months: u.subscriptionMonths,
    subscription_started_at: u.subscriptionStartedAt,
    subscription_expires_at: u.subscriptionExpiresAt,
    is_active: u.isActive,
    deleted_at: u.deletedAt,
    approval_status: u.approvalStatus,
    allowed_sections: u.allowedSections,
    allow_hide_branding: Number(u.allowHideBranding || 0),
    last_active_at: u.lastActiveAt,
    created_at: u.createdAt,
  }));

  const [features, settings] = await Promise.all([listCustomFeatures(), getSiteSettings()]);
  return {
    exportedAt: new Date().toISOString(),
    users: mappedUsers,
    features,
    siteSettings: settings,
  };
}

export async function importUsersVault(vault: {
  users?: BackupUserRow[];
  features?: CustomFeatureRecord[];
  siteSettings?: Partial<SiteSettings>;
}): Promise<{restoredUsers: number; restoredFeatures: number; addedUserNames: string[]}> {
  await ensureLegacySeeded();
  let restoredUsers = 0;
  let restoredFeatures = 0;
  const addedUserNames: string[] = [];

  if (Array.isArray(vault.users)) {
    for (const u of vault.users) {
      if (!u?.id || !u?.email || !u?.password_hash) continue;
      try {
        const cleanEmail = normalizeEmail(u.email);
        const cleanUsername = u.username ? normalizeUsername(u.username) : null;
        const existingRows = await db
          .select()
          .from(users)
          .where(or(eq(users.id, u.id), eq(users.email, cleanEmail)))
          .limit(1);
        const existing = existingRows[0];

        const incomingApproval: ApprovalStatus =
          u.approval_status === 'pending' || u.approval_status === 'rejected'
            ? u.approval_status
            : 'approved';

        let safeUsername = cleanUsername;
        if (safeUsername) {
          const ownerRows = await db
            .select({id: users.id})
            .from(users)
            .where(eq(users.username, safeUsername))
            .limit(1);
          if (ownerRows[0] && (!existing || ownerRows[0].id !== existing.id)) {
            safeUsername = `${safeUsername.slice(0, 28)}_${crypto.randomBytes(2).toString('hex')}`;
          }
        }

        if (existing) {
          const mergedPasscodeEnc = u.passcode_enc || existing.passcodeEnc || null;
          const finalApproval: ApprovalStatus =
            incomingApproval === 'approved' || existing.approvalStatus === 'approved'
              ? incomingApproval === 'rejected'
                ? 'rejected'
                : 'approved'
              : incomingApproval;
          const finalActive =
            finalApproval === 'approved' ? (u.is_active === 0 ? 0 : 1) : 0;
          const finalDeletedAt =
            finalActive === 1 ? null : (u.deleted_at ?? existing.deletedAt ?? null);
          const nextName = u.name || safeUsername || cleanEmail;
          const nextRole: UserRole = u.role === 'admin' ? 'admin' : 'user';

          const nextAllowHide = Number(u.allow_hide_branding ?? existing.allowHideBranding ?? 0) === 1 ? 1 : 0;

          const isDifferent =
            cleanEmail !== existing.email ||
            (safeUsername && safeUsername !== existing.username) ||
            nextName !== existing.name ||
            nextRole !== existing.role ||
            (u.password_hash && u.password_hash !== existing.passwordHash) ||
            mergedPasscodeEnc !== existing.passcodeEnc ||
            (u.subscription_months ?? existing.subscriptionMonths) !== existing.subscriptionMonths ||
            (u.subscription_expires_at ?? existing.subscriptionExpiresAt) !== existing.subscriptionExpiresAt ||
            finalActive !== existing.isActive ||
            finalDeletedAt !== (existing.deletedAt ?? null) ||
            finalApproval !== existing.approvalStatus ||
            (u.allowed_sections !== undefined && u.allowed_sections !== existing.allowedSections) ||
            nextAllowHide !== (existing.allowHideBranding ?? 0);

          if (!isDifferent) continue;

          if (existing.approvalStatus === 'pending' && finalApproval === 'approved') {
            addedUserNames.push(nextName);
          }

          await db
            .update(users)
            .set({
              email: cleanEmail,
              username: safeUsername ?? existing.username,
              name: nextName,
              bio: u.bio ?? existing.bio,
              specialty: u.specialty ?? existing.specialty,
              avatarUrl: u.avatar_url ?? existing.avatarUrl,
              role: nextRole,
              passwordHash: u.password_hash || existing.passwordHash,
              passcodeEnc: mergedPasscodeEnc,
              recoveryCodeHash: u.recovery_code_hash ?? existing.recoveryCodeHash,
              subscriptionMonths: u.subscription_months ?? existing.subscriptionMonths,
              subscriptionStartedAt: u.subscription_started_at ?? existing.subscriptionStartedAt,
              subscriptionExpiresAt: u.subscription_expires_at ?? existing.subscriptionExpiresAt,
              isActive: finalActive,
              deletedAt: finalDeletedAt,
              approvalStatus: finalApproval,
              allowedSections: u.allowed_sections ?? existing.allowedSections,
              allowHideBranding: nextAllowHide,
            })
            .where(eq(users.id, existing.id));
          restoredUsers += 1;
        } else {
          const nextName = u.name || safeUsername || cleanEmail;
          const isApprovedActive = incomingApproval === 'approved' && u.is_active !== 0;
          await db
            .insert(users)
            .values({
              id: u.id,
              email: cleanEmail,
              username: safeUsername,
              name: nextName,
              bio: u.bio ?? null,
              specialty: u.specialty ?? null,
              avatarUrl: u.avatar_url ?? null,
              role: u.role === 'admin' ? 'admin' : 'user',
              passwordHash: u.password_hash,
              passcodeEnc: u.passcode_enc ?? null,
              recoveryCodeHash: u.recovery_code_hash ?? null,
              subscriptionMonths: u.subscription_months ?? null,
              subscriptionStartedAt: u.subscription_started_at ?? null,
              subscriptionExpiresAt: u.subscription_expires_at ?? null,
              isActive: isApprovedActive ? 1 : 0,
              deletedAt: u.deleted_at ?? null,
              approvalStatus: incomingApproval,
              allowedSections: u.allowed_sections ?? null,
              allowHideBranding: Number(u.allow_hide_branding ?? 0) === 1 ? 1 : 0,
              lastActiveAt: u.last_active_at ?? null,
              createdAt: u.created_at || new Date().toISOString(),
            })
            .onConflictDoNothing();
          restoredUsers += 1;
          addedUserNames.push(nextName);
        }
      } catch {
        // skip conflicting edge row safely
      }
    }
  }

  if (Array.isArray(vault.features)) {
    for (const f of vault.features) {
      if (!f?.id || !f?.slug || !f?.titleAr || !f?.sectionUrl) continue;
      const inserted = await db
        .insert(customFeatures)
        .values({
          id: f.id,
          slug: f.slug,
          titleAr: f.titleAr,
          titleEn: f.titleEn || f.titleAr,
          description: f.description || '',
          sectionUrl: f.sectionUrl,
          iconName: f.iconName || 'Sparkles',
          createdBy: f.createdBy || 'admin',
          createdAt: f.createdAt || new Date().toISOString(),
        })
        .onConflictDoNothing()
        .returning({id: customFeatures.id});
      if (inserted.length > 0) restoredFeatures += 1;
    }
  }

  if (vault.siteSettings) {
    await updateSiteSettings(vault.siteSettings);
  }

  return {restoredUsers, restoredFeatures, addedUserNames};
}

export async function importGoogleSignupRequests(
  requests: Array<{
    email: string;
    username?: string | null;
    name: string;
    status?: string;
    createdAt?: string;
  }>
): Promise<{imported: number; pendingCount: number}> {
  await ensureLegacySeeded();
  let imported = 0;
  for (const r of requests) {
    if (!r || (r.status && r.status !== 'pending')) continue;
    const email = normalizeEmail(r.email || '');
    if (!isValidEmail(email)) continue;
    const designatedAdminEmail = getDefaultAdminEmailHint().toLowerCase();
    if (email === designatedAdminEmail) continue;

    const existing = await db
      .select({id: users.id})
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) continue;

    const cleanName = stripInvisibleChars(r.name || '').trim().slice(0, 80) || email.split('@')[0];
    let username = normalizeUsername(r.username || email.split('@')[0] || 'user')
      .replace(/[^a-z0-9._-]/g, '_')
      .slice(0, 30);
    if (!username || username.length < 2) {
      username = `user_${crypto.randomBytes(2).toString('hex')}`;
    }
    const usernameTaken = await db
      .select({id: users.id})
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    if (usernameTaken[0]) {
      username = `${username.slice(0, 26)}_${crypto.randomBytes(2).toString('hex')}`;
    }

    const id = crypto.randomUUID();
    const createdAt =
      r.createdAt && !Number.isNaN(Date.parse(r.createdAt))
        ? new Date(r.createdAt).toISOString()
        : new Date().toISOString();
    const randomHash = hashPassword(crypto.randomBytes(24).toString('hex'));

    try {
      await db.insert(users).values({
        id,
        email,
        username,
        name: cleanName,
        role: 'user',
        passwordHash: randomHash,
        isActive: 0,
        approvalStatus: 'pending',
        createdAt,
      });
      imported += 1;
    } catch {
      // ignore conflict
    }
  }
  return {imported, pendingCount: await countPendingUsers()};
}

export async function listCustomFeatures(): Promise<CustomFeatureRecord[]> {
  await ensureLegacySeeded();
  const rows = await db
    .select()
    .from(customFeatures)
    .orderBy(desc(customFeatures.createdAt));
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    titleAr: r.titleAr,
    titleEn: r.titleEn,
    description: r.description,
    sectionUrl: r.sectionUrl,
    iconName: r.iconName,
    createdBy: r.createdBy,
    createdAt: r.createdAt,
  }));
}

export async function createCustomFeature(params: {
  titleAr: string;
  titleEn: string;
  description: string;
  sectionUrl: string;
  iconName?: string;
  createdBy: string;
}): Promise<CustomFeatureRecord> {
  await ensureLegacySeeded();
  const id = crypto.randomUUID();
  const baseSlug = (params.titleEn || params.titleAr)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const slug = `custom_${baseSlug || 'feature'}_${crypto.randomBytes(2).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const titleAr = params.titleAr.trim().slice(0, 100);
  const titleEn = params.titleEn.trim().slice(0, 100) || titleAr;
  const description = params.description.trim().slice(0, 400);
  const sectionUrl = params.sectionUrl.trim().slice(0, 500);
  const iconName = (params.iconName || 'Sparkles').trim().slice(0, 40);

  await db.insert(customFeatures).values({
    id,
    slug,
    titleAr,
    titleEn,
    description,
    sectionUrl,
    iconName,
    createdBy: params.createdBy,
    createdAt,
  });

  return {
    id,
    slug,
    titleAr,
    titleEn,
    description,
    sectionUrl,
    iconName,
    createdBy: params.createdBy,
    createdAt,
  };
}

export async function deleteCustomFeature(id: string): Promise<boolean> {
  await ensureLegacySeeded();
  const deleted = await db
    .delete(customFeatures)
    .where(eq(customFeatures.id, id))
    .returning({id: customFeatures.id});
  return deleted.length > 0;
}

export function resolveSafeUploadPath(storedFilename: string): string | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(storedFilename)) return null;
  const resolved = path.resolve(UPLOADS_ROOT, storedFilename);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return resolved;
}

export async function saveEhaDItem(params: {
  departmentId: string;
  title: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  uploadedByEmail: string;
}): Promise<EhaDItemRecord> {
  ensureUploadDirsSync();
  const id = crypto.randomUUID();
  const rawExt = path.extname(params.originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const ext = rawExt && rawExt.length <= 10 ? rawExt : '.bin';
  const storedFilename = `${id}${ext}`;
  const targetPath = resolveSafeUploadPath(storedFilename);
  if (!targetPath) throw new Error('Invalid file path');

  await fs.writeFile(targetPath, params.buffer);

  const isImg =
    params.mimeType.startsWith('image/') ||
    ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext);
  const kind: 'image' | 'document' = isImg ? 'image' : 'document';
  const createdAt = new Date().toISOString();
  const title = params.title.trim() || params.originalName;

  await db.insert(ehaDItems).values({
    id,
    departmentId: params.departmentId,
    title,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    kind,
    sizeBytes: params.buffer.length,
    storedFilename,
    uploadedByEmail: params.uploadedByEmail,
    createdAt,
  });

  return {
    id,
    departmentId: params.departmentId,
    title,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    kind,
    sizeBytes: params.buffer.length,
    storedFilename,
    uploadedByEmail: params.uploadedByEmail,
    createdAt,
  };
}

export async function listEhaDItems(departmentId?: string): Promise<EhaDItemRecord[]> {
  const rows = departmentId
    ? await db
        .select()
        .from(ehaDItems)
        .where(eq(ehaDItems.departmentId, departmentId))
        .orderBy(desc(ehaDItems.createdAt))
    : await db.select().from(ehaDItems).orderBy(desc(ehaDItems.createdAt));

  return rows.map((r) => ({
    id: r.id,
    departmentId: r.departmentId,
    title: r.title,
    originalName: r.originalName,
    mimeType: r.mimeType,
    kind: r.kind === 'image' ? 'image' : 'document',
    sizeBytes: r.sizeBytes,
    storedFilename: r.storedFilename,
    uploadedByEmail: r.uploadedByEmail,
    createdAt: r.createdAt,
  }));
}

export async function getEhaDCountsByDepartment(): Promise<Record<string, number>> {
  const rows = await db.select({departmentId: ehaDItems.departmentId}).from(ehaDItems);
  const counts: Record<string, number> = {};
  for (const r of rows) {
    counts[r.departmentId] = (counts[r.departmentId] || 0) + 1;
  }
  return counts;
}

export async function getEhaDItemById(id: string): Promise<EhaDItemRecord | null> {
  const rows = await db.select().from(ehaDItems).where(eq(ehaDItems.id, id)).limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    departmentId: r.departmentId,
    title: r.title,
    originalName: r.originalName,
    mimeType: r.mimeType,
    kind: r.kind === 'image' ? 'image' : 'document',
    sizeBytes: r.sizeBytes,
    storedFilename: r.storedFilename,
    uploadedByEmail: r.uploadedByEmail,
    createdAt: r.createdAt,
  };
}

export async function deleteEhaDItem(id: string): Promise<boolean> {
  const item = await getEhaDItemById(id);
  if (!item) return false;
  const target = resolveSafeUploadPath(item.storedFilename);
  if (target) {
    await fs.rm(target, {force: true}).catch(() => {});
  }
  const deleted = await db
    .delete(ehaDItems)
    .where(eq(ehaDItems.id, id))
    .returning({id: ehaDItems.id});
  return deleted.length > 0;
}

// --- User Profile & Progress ---
export async function updateOwnProfile(
  userId: string,
  updates: {
    name?: string;
    username?: string;
    bio?: string;
    specialty?: string;
    avatarUrl?: string | null;
    newPassword?: string;
  }
): Promise<PublicUser | null> {
  await ensureLegacySeeded();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const existing = rows[0];
  if (!existing) return null;

  const nextName =
    typeof updates.name === 'string' && updates.name.trim()
      ? updates.name.trim().slice(0, 80)
      : existing.name;

  let nextUsername = existing.username;
  if (typeof updates.username === 'string' && updates.username.trim()) {
    const normalized = normalizeUsername(updates.username);
    if (!/^[a-z0-9._-]{2,40}$/.test(normalized)) {
      throw new Error('INVALID_USERNAME');
    }
    const conflict = await db
      .select({id: users.id})
      .from(users)
      .where(and(eq(users.username, normalized), ne(users.id, userId)))
      .limit(1);
    if (conflict.length > 0) throw new Error('USERNAME_TAKEN');
    nextUsername = normalized;
  }

  const nextBio =
    typeof updates.bio === 'string' ? updates.bio.trim().slice(0, 300) : existing.bio ?? null;
  const nextSpecialty =
    typeof updates.specialty === 'string'
      ? updates.specialty.trim().slice(0, 120)
      : existing.specialty ?? null;

  let nextAvatarUrl = existing.avatarUrl ?? null;
  if (updates.avatarUrl === null) {
    nextAvatarUrl = null;
  } else if (typeof updates.avatarUrl === 'string' && updates.avatarUrl.startsWith('data:image/')) {
    if (updates.avatarUrl.length <= 2_500_000) {
      nextAvatarUrl = updates.avatarUrl;
    }
  }

  if (typeof updates.newPassword === 'string' && updates.newPassword.length > 0) {
    const cleanNewPass = normalizePasscodeInput(updates.newPassword);
    if (cleanNewPass.length < 3 || cleanNewPass.length > 128) {
      throw new Error('INVALID_PASSWORD');
    }
    const newHash = hashPassword(cleanNewPass);
    const newEnc = existing.role === 'user' ? encryptSubscriberPasscode(cleanNewPass) : null;
    await db
      .update(users)
      .set({
        name: nextName,
        username: nextUsername,
        bio: nextBio,
        specialty: nextSpecialty,
        avatarUrl: nextAvatarUrl,
        passwordHash: newHash,
        passcodeEnc: newEnc,
      })
      .where(eq(users.id, userId));
  } else {
    await db
      .update(users)
      .set({
        name: nextName,
        username: nextUsername,
        bio: nextBio,
        specialty: nextSpecialty,
        avatarUrl: nextAvatarUrl,
      })
      .where(eq(users.id, userId));
  }

  return findUserById(userId);
}

export async function getUserProfileStats(userId: string) {
  await ensureLegacySeeded();
  const [recentLogs, tasks, pomoRows, quranRows, adhkarRows] = await Promise.all([
    db
      .select()
      .from(userActivityLogs)
      .where(eq(userActivityLogs.userId, userId))
      .orderBy(desc(userActivityLogs.createdAt))
      .limit(150),
    db.select().from(studyTasks).where(eq(studyTasks.userId, userId)),
    db.select().from(studyPomodoroStats).where(eq(studyPomodoroStats.userId, userId)).limit(1),
    db.select().from(quranProgress).where(eq(quranProgress.userId, userId)),
    db.select().from(customAdhkar).where(eq(customAdhkar.userId, userId)),
  ]);

  const breakdownMap = new Map<string, {actionKey: string; actionLabel: string; count: number}>();
  for (const l of recentLogs) {
    const k = `${l.actionKey}::${l.actionLabel}`;
    const existing = breakdownMap.get(k);
    if (existing) existing.count += 1;
    else breakdownMap.set(k, {actionKey: l.actionKey, actionLabel: l.actionLabel, count: 1});
  }
  const usageBreakdown = Array.from(breakdownMap.values()).sort((a, b) => b.count - a.count);

  const searchRows = recentLogs.filter((l) => l.actionKey === 'site_search').slice(0, 40);
  const visitRows = recentLogs
    .filter(
      (l) =>
        l.actionKey === 'section_visit' ||
        l.actionKey.startsWith('open_') ||
        l.actionKey.startsWith('visit_')
    )
    .slice(0, 40);

  const tasksDone = tasks.filter((t) => t.completed === 1).length;
  const quranAyahs = quranRows.reduce((s, r) => s + Number(r.memorizedAyahs || 0), 0);
  const totalDhikr = adhkarRows.reduce((s, r) => s + Number(r.currentCount || 0), 0);

  return {
    totalActions: recentLogs.length,
    usageBreakdown,
    recentActivities: recentLogs.slice(0, 60).map((a) => ({
      id: a.id,
      userId: a.userId,
      actionKey: a.actionKey,
      actionLabel: a.actionLabel,
      detail: a.detail ?? null,
      createdAt: a.createdAt,
    })),
    searchHistory: searchRows.map((s) => ({
      id: s.id,
      actionKey: s.actionKey,
      actionLabel: s.actionLabel,
      detail: s.detail ?? null,
      createdAt: s.createdAt,
    })),
    visitHistory: visitRows.map((v) => ({
      id: v.id,
      actionKey: v.actionKey,
      actionLabel: v.actionLabel,
      detail: v.detail ?? null,
      createdAt: v.createdAt,
    })),
    studyStats: {
      tasksTotal: tasks.length,
      tasksCompleted: tasksDone,
      pomodoroSessions: Number(pomoRows[0]?.sessionsCount || 0),
      pomodoroMinutes: Number(pomoRows[0]?.totalMinutes || 0),
      quranSurahsTracked: quranRows.length,
      quranAyahsMemorized: quranAyahs,
      customAdhkarCount: totalDhikr,
    },
  };
}

// --- Study Space CRUD ---
export interface StudyTaskRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  createdAt: string;
}

export async function listStudyTasks(userId: string): Promise<StudyTaskRecord[]> {
  const rows = await db
    .select()
    .from(studyTasks)
    .where(eq(studyTasks.userId, userId))
    .orderBy(asc(studyTasks.completed), desc(studyTasks.createdAt));

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    title: r.title,
    subject: r.subject || '',
    dueDate: r.dueDate || '',
    priority: r.priority === 'high' ? 'high' : r.priority === 'low' ? 'low' : 'medium',
    completed: r.completed === 1,
    createdAt: r.createdAt,
  }));
}

export async function createStudyTask(
  userId: string,
  input: {title: string; subject?: string; dueDate?: string; priority?: string}
): Promise<StudyTaskRecord> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const title = input.title.trim().slice(0, 200);
  const subject = (input.subject || '').trim().slice(0, 80);
  const dueDate = (input.dueDate || '').trim().slice(0, 40);
  const priority =
    input.priority === 'high' ? 'high' : input.priority === 'low' ? 'low' : 'medium';

  await db.insert(studyTasks).values({
    id,
    userId,
    title,
    subject,
    dueDate,
    priority,
    completed: 0,
    createdAt,
  });

  return {id, userId, title, subject, dueDate, priority, completed: false, createdAt};
}

export async function toggleStudyTask(
  userId: string,
  taskId: string,
  completed: boolean
): Promise<boolean> {
  const updated = await db
    .update(studyTasks)
    .set({completed: completed ? 1 : 0})
    .where(and(eq(studyTasks.id, taskId), eq(studyTasks.userId, userId)))
    .returning({id: studyTasks.id});
  return updated.length > 0;
}

export async function deleteStudyTask(userId: string, taskId: string): Promise<boolean> {
  const deleted = await db
    .delete(studyTasks)
    .where(and(eq(studyTasks.id, taskId), eq(studyTasks.userId, userId)))
    .returning({id: studyTasks.id});
  return deleted.length > 0;
}

export interface StudyScheduleRecord {
  id: string;
  userId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  title: string;
  subject: string;
  createdAt: string;
}

export async function listStudySchedule(userId: string): Promise<StudyScheduleRecord[]> {
  const rows = await db
    .select()
    .from(studySchedule)
    .where(eq(studySchedule.userId, userId))
    .orderBy(asc(studySchedule.startTime));

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    dayOfWeek: r.dayOfWeek,
    startTime: r.startTime,
    endTime: r.endTime,
    title: r.title,
    subject: r.subject || '',
    createdAt: r.createdAt,
  }));
}

export async function createStudyScheduleSlot(
  userId: string,
  input: {dayOfWeek: string; startTime: string; endTime: string; title: string; subject?: string}
): Promise<StudyScheduleRecord> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const dayOfWeek = input.dayOfWeek.trim().slice(0, 30);
  const startTime = input.startTime.trim().slice(0, 20);
  const endTime = input.endTime.trim().slice(0, 20);
  const title = input.title.trim().slice(0, 150);
  const subject = (input.subject || '').trim().slice(0, 80);

  await db.insert(studySchedule).values({
    id,
    userId,
    dayOfWeek,
    startTime,
    endTime,
    title,
    subject,
    createdAt,
  });

  return {id, userId, dayOfWeek, startTime, endTime, title, subject, createdAt};
}

export async function deleteStudyScheduleSlot(userId: string, slotId: string): Promise<boolean> {
  const deleted = await db
    .delete(studySchedule)
    .where(and(eq(studySchedule.id, slotId), eq(studySchedule.userId, userId)))
    .returning({id: studySchedule.id});
  return deleted.length > 0;
}

export async function recordPomodoroSession(userId: string, minutes: number) {
  const now = new Date().toISOString();
  const mins = Math.max(1, Math.min(180, Math.round(minutes)));
  const rows = await db
    .select()
    .from(studyPomodoroStats)
    .where(eq(studyPomodoroStats.userId, userId))
    .limit(1);
  const existing = rows[0];
  if (existing) {
    const nextSessions = existing.sessionsCount + 1;
    const nextMins = existing.totalMinutes + mins;
    await db
      .update(studyPomodoroStats)
      .set({sessionsCount: nextSessions, totalMinutes: nextMins, updatedAt: now})
      .where(eq(studyPomodoroStats.userId, userId));
    return {sessionsCount: nextSessions, totalMinutes: nextMins};
  }
  await db.insert(studyPomodoroStats).values({
    userId,
    sessionsCount: 1,
    totalMinutes: mins,
    updatedAt: now,
  });
  return {sessionsCount: 1, totalMinutes: mins};
}

export async function getPomodoroStats(userId: string) {
  const rows = await db
    .select()
    .from(studyPomodoroStats)
    .where(eq(studyPomodoroStats.userId, userId))
    .limit(1);
  return {
    sessionsCount: Number(rows[0]?.sessionsCount || 0),
    totalMinutes: Number(rows[0]?.totalMinutes || 0),
  };
}

export interface QuranProgressRecord {
  id: string;
  userId: string;
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  memorizedAyahs: number;
  status: 'new' | 'memorizing' | 'mastered';
  reviewDay: string;
  lastReviewedAt: string | null;
  notes: string;
}

export async function listQuranProgress(userId: string): Promise<QuranProgressRecord[]> {
  const rows = await db
    .select()
    .from(quranProgress)
    .where(eq(quranProgress.userId, userId))
    .orderBy(asc(quranProgress.surahNumber));
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    surahNumber: r.surahNumber,
    surahName: r.surahName,
    totalAyahs: r.totalAyahs,
    memorizedAyahs: r.memorizedAyahs,
    status: r.status === 'mastered' ? 'mastered' : r.status === 'new' ? 'new' : 'memorizing',
    reviewDay: r.reviewDay || 'يومياً',
    lastReviewedAt: r.lastReviewedAt || null,
    notes: r.notes || '',
  }));
}

export async function upsertQuranProgress(
  userId: string,
  input: {
    surahNumber: number;
    surahName: string;
    totalAyahs: number;
    memorizedAyahs: number;
    status: 'new' | 'memorizing' | 'mastered';
    reviewDay?: string;
    notes?: string;
  }
): Promise<QuranProgressRecord> {
  const existingRows = await db
    .select({id: quranProgress.id})
    .from(quranProgress)
    .where(and(eq(quranProgress.userId, userId), eq(quranProgress.surahNumber, input.surahNumber)))
    .limit(1);
  const existing = existingRows[0];
  const now = new Date().toISOString();
  const id = existing?.id || crypto.randomUUID();
  const reviewDay = (input.reviewDay || 'يومياً').trim().slice(0, 40);
  const notes = (input.notes || '').trim().slice(0, 200);
  const memorized = Math.max(0, Math.min(input.totalAyahs, Math.round(input.memorizedAyahs)));

  if (existing) {
    await db
      .update(quranProgress)
      .set({
        memorizedAyahs: memorized,
        status: input.status,
        reviewDay,
        lastReviewedAt: now,
        notes,
      })
      .where(and(eq(quranProgress.id, id), eq(quranProgress.userId, userId)));
  } else {
    await db.insert(quranProgress).values({
      id,
      userId,
      surahNumber: input.surahNumber,
      surahName: input.surahName,
      totalAyahs: input.totalAyahs,
      memorizedAyahs: memorized,
      status: input.status,
      reviewDay,
      lastReviewedAt: now,
      notes,
    });
  }

  return {
    id,
    userId,
    surahNumber: input.surahNumber,
    surahName: input.surahName,
    totalAyahs: input.totalAyahs,
    memorizedAyahs: memorized,
    status: input.status,
    reviewDay,
    lastReviewedAt: now,
    notes,
  };
}

export async function deleteQuranProgress(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(quranProgress)
    .where(and(eq(quranProgress.id, id), eq(quranProgress.userId, userId)))
    .returning({id: quranProgress.id});
  return deleted.length > 0;
}

export interface CustomAdhkarRecord {
  id: string;
  userId: string;
  title: string;
  arabicText: string;
  category: string;
  targetCount: number;
  currentCount: number;
  createdAt: string;
}

export async function listCustomAdhkar(userId: string): Promise<CustomAdhkarRecord[]> {
  const rows = await db
    .select()
    .from(customAdhkar)
    .where(eq(customAdhkar.userId, userId))
    .orderBy(desc(customAdhkar.createdAt));
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    title: r.title,
    arabicText: r.arabicText,
    category: r.category,
    targetCount: r.targetCount,
    currentCount: r.currentCount,
    createdAt: r.createdAt,
  }));
}

export async function createCustomDhikr(
  userId: string,
  input: {title: string; arabicText: string; category?: string; targetCount?: number}
): Promise<CustomAdhkarRecord> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const title = input.title.trim().slice(0, 120);
  const arabicText = input.arabicText.trim().slice(0, 800);
  const category = (input.category || 'custom').trim().slice(0, 30);
  const targetCount = Math.max(1, Math.min(10000, Math.round(input.targetCount || 33)));

  await db.insert(customAdhkar).values({
    id,
    userId,
    title,
    arabicText,
    category,
    targetCount,
    currentCount: 0,
    createdAt,
  });

  return {
    id,
    userId,
    title,
    arabicText,
    category,
    targetCount,
    currentCount: 0,
    createdAt,
  };
}

export async function updateCustomDhikrCount(
  userId: string,
  id: string,
  currentCount: number
): Promise<boolean> {
  const updated = await db
    .update(customAdhkar)
    .set({currentCount: Math.max(0, Math.round(currentCount))})
    .where(and(eq(customAdhkar.id, id), eq(customAdhkar.userId, userId)))
    .returning({id: customAdhkar.id});
  return updated.length > 0;
}

export async function deleteCustomDhikr(userId: string, id: string): Promise<boolean> {
  const deleted = await db
    .delete(customAdhkar)
    .where(and(eq(customAdhkar.id, id), eq(customAdhkar.userId, userId)))
    .returning({id: customAdhkar.id});
  return deleted.length > 0;
}

export interface MeetingMessageRecord {
  id: string;
  roomCode: string;
  userId: string;
  senderName: string;
  senderUsername: string | null;
  content: string;
  createdAt: string;
}

export async function ensureMeetingRoom(codeRaw: string, title: string, hostUserId: string) {
  const code =
    codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) || 'EHA-STUDY';
  const existing = await db
    .select()
    .from(meetingRooms)
    .where(eq(meetingRooms.code, code))
    .limit(1);
  if (existing[0]) {
    return {
      code: existing[0].code,
      title: existing[0].title,
      hostUserId: existing[0].hostUserId,
      createdAt: existing[0].createdAt,
    };
  }
  const now = new Date().toISOString();
  const cleanTitle = title.trim().slice(0, 120) || `غرفة ${code}`;
  await db
    .insert(meetingRooms)
    .values({code, title: cleanTitle, hostUserId, createdAt: now})
    .onConflictDoNothing();
  return {code, title: cleanTitle, hostUserId, createdAt: now};
}

export async function saveMeetingMessage(params: {
  roomCode: string;
  userId: string;
  senderName: string;
  senderUsername: string | null;
  content: string;
}): Promise<MeetingMessageRecord> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const roomCode = params.roomCode.trim().toUpperCase();
  const content = params.content.trim().slice(0, 2000);
  await db.insert(meetingMessages).values({
    id,
    roomCode,
    userId: params.userId,
    senderName: params.senderName,
    senderUsername: params.senderUsername,
    content,
    createdAt,
  });
  return {
    id,
    roomCode,
    userId: params.userId,
    senderName: params.senderName,
    senderUsername: params.senderUsername,
    content,
    createdAt,
  };
}

export async function listMeetingMessages(roomCodeRaw: string): Promise<MeetingMessageRecord[]> {
  const roomCode = roomCodeRaw.trim().toUpperCase();
  const rows = await db
    .select()
    .from(meetingMessages)
    .where(eq(meetingMessages.roomCode, roomCode))
    .orderBy(desc(meetingMessages.createdAt))
    .limit(150);
  return rows.reverse().map((r) => ({
    id: r.id,
    roomCode: r.roomCode,
    userId: r.userId,
    senderName: r.senderName,
    senderUsername: r.senderUsername,
    content: r.content,
    createdAt: r.createdAt,
  }));
}

export interface StudyScheduleImageRecord {
  userId: string;
  storedFilename: string;
  originalName: string;
  mimeType: string;
  updatedAt: string;
}

export async function getStudyScheduleImage(userId: string): Promise<StudyScheduleImageRecord | null> {
  const rows = await db
    .select()
    .from(studyScheduleImages)
    .where(eq(studyScheduleImages.userId, userId))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    userId: r.userId,
    storedFilename: r.storedFilename,
    originalName: r.originalName,
    mimeType: r.mimeType,
    updatedAt: r.updatedAt,
  };
}

export async function saveStudyScheduleImage(params: {
  userId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<StudyScheduleImageRecord> {
  ensureUploadDirsSync();
  const existing = await getStudyScheduleImage(params.userId);
  if (existing) {
    const prevPath = resolveSafeUploadPath(existing.storedFilename);
    if (prevPath) {
      await fs.rm(prevPath, {force: true}).catch(() => {});
    }
  }

  const rawExt = path.extname(params.originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const ext = ['.png', '.jpg', '.jpeg', '.webp'].includes(rawExt) ? rawExt : '.png';
  const storedFilename = `schedule-${crypto.randomUUID()}${ext}`;
  const targetPath = resolveSafeUploadPath(storedFilename);
  if (!targetPath) throw new Error('Invalid path');
  await fs.writeFile(targetPath, params.buffer);

  const updatedAt = new Date().toISOString();
  const cleanName = params.originalName.trim().slice(0, 120) || `schedule${ext}`;
  const cleanMime = params.mimeType.startsWith('image/') ? params.mimeType : 'image/png';

  await db
    .insert(studyScheduleImages)
    .values({
      userId: params.userId,
      storedFilename,
      originalName: cleanName,
      mimeType: cleanMime,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: studyScheduleImages.userId,
      set: {
        storedFilename,
        originalName: cleanName,
        mimeType: cleanMime,
        updatedAt,
      },
    });

  return {
    userId: params.userId,
    storedFilename,
    originalName: cleanName,
    mimeType: cleanMime,
    updatedAt,
  };
}

export async function deleteStudyScheduleImage(userId: string): Promise<boolean> {
  const existing = await getStudyScheduleImage(userId);
  if (!existing) return false;
  const prevPath = resolveSafeUploadPath(existing.storedFilename);
  if (prevPath) {
    await fs.rm(prevPath, {force: true}).catch(() => {});
  }
  const deleted = await db
    .delete(studyScheduleImages)
    .where(eq(studyScheduleImages.userId, userId))
    .returning({userId: studyScheduleImages.userId});
  return deleted.length > 0;
}

// --- Persistent Background Jobs ---
export type BackgroundJobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface BackgroundJobRecord {
  id: string;
  userId: string;
  toolKey: string;
  title: string;
  status: BackgroundJobStatus;
  progress: number;
  progressLabel: string;
  partialData: unknown | null;
  resultData: unknown | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

function safeParseJsonOrNull(str: string | null): unknown | null {
  if (!str) return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

type DbJobRow = typeof backgroundJobs.$inferSelect;

function mapJobRow(r: DbJobRow): BackgroundJobRecord {
  const isStaleRunning =
    (r.status === 'pending' || r.status === 'running') &&
    r.updatedAt < SERVER_BOOT_ISO;
  return {
    id: r.id,
    userId: r.userId,
    toolKey: r.toolKey,
    title: r.title,
    status: isStaleRunning ? 'failed' : (r.status as BackgroundJobStatus),
    progress: Number(r.progress || 0),
    progressLabel: r.progressLabel || '',
    partialData: safeParseJsonOrNull(r.partialJson),
    resultData: safeParseJsonOrNull(r.resultJson),
    errorMessage: isStaleRunning
      ? r.errorMessage || 'توقف الخادم مؤقتاً أثناء تنفيذ العملية، يمكنك إعادة تشغيلها.'
      : r.errorMessage || null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export async function createBackgroundJob(params: {
  id?: string;
  userId: string;
  toolKey: string;
  title: string;
  progressLabel?: string;
  partialData?: unknown;
}): Promise<BackgroundJobRecord> {
  const id = params.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const toolKey = params.toolKey.trim().slice(0, 48);
  const title = (params.title || 'مهمة معالجة').trim().slice(0, 140);
  const progressLabel = (params.progressLabel || 'جاري تجهيز العملية...').trim().slice(0, 160);
  const partialJson = params.partialData !== undefined ? JSON.stringify(params.partialData) : null;

  await db.insert(backgroundJobs).values({
    id,
    userId: params.userId,
    toolKey,
    title,
    status: 'running',
    progress: 2,
    progressLabel,
    partialJson,
    resultJson: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  });

  void (async () => {
    try {
      const olderJobs = await db
        .select({id: backgroundJobs.id})
        .from(backgroundJobs)
        .where(eq(backgroundJobs.userId, params.userId))
        .orderBy(desc(backgroundJobs.createdAt))
        .offset(120);
      if (olderJobs.length > 0) {
        await db
          .delete(backgroundJobs)
          .where(inArray(backgroundJobs.id, olderJobs.map((j) => j.id)));
      }
    } catch {
      // non-fatal background cleanup
    }
  })();

  return {
    id,
    userId: params.userId,
    toolKey,
    title,
    status: 'running',
    progress: 2,
    progressLabel,
    partialData: params.partialData ?? null,
    resultData: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateBackgroundJob(
  jobId: string,
  userId: string,
  patch: {
    status?: BackgroundJobStatus;
    progress?: number;
    progressLabel?: string;
    partialData?: unknown;
    resultData?: unknown;
    errorMessage?: string | null;
  }
): Promise<void> {
  const now = new Date().toISOString();
  const updates: Partial<typeof backgroundJobs.$inferInsert> = {
    updatedAt: now,
  };
  if (patch.status !== undefined) {
    updates.status = patch.status;
  }
  if (typeof patch.progress === 'number') {
    updates.progress = Math.max(0, Math.min(100, Math.round(patch.progress)));
  }
  if (typeof patch.progressLabel === 'string') {
    updates.progressLabel = patch.progressLabel.slice(0, 180);
  }
  if (patch.partialData !== undefined) {
    updates.partialJson = JSON.stringify(patch.partialData);
  }
  if (patch.resultData !== undefined) {
    updates.resultJson = JSON.stringify(patch.resultData);
  }
  if (patch.errorMessage !== undefined) {
    updates.errorMessage = patch.errorMessage;
  }

  await db
    .update(backgroundJobs)
    .set(updates)
    .where(and(eq(backgroundJobs.id, jobId), eq(backgroundJobs.userId, userId)));
}

export async function getBackgroundJob(
  jobId: string,
  userId: string
): Promise<BackgroundJobRecord | null> {
  const rows = await db
    .select()
    .from(backgroundJobs)
    .where(and(eq(backgroundJobs.id, jobId), eq(backgroundJobs.userId, userId)))
    .limit(1);
  return rows[0] ? mapJobRow(rows[0]) : null;
}

export async function listBackgroundJobs(
  userId: string,
  toolKey?: string,
  limit = 15
): Promise<BackgroundJobRecord[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.round(limit)));
  const rows = toolKey
    ? await db
        .select()
        .from(backgroundJobs)
        .where(and(eq(backgroundJobs.userId, userId), eq(backgroundJobs.toolKey, toolKey)))
        .orderBy(desc(backgroundJobs.createdAt))
        .limit(safeLimit)
    : await db
        .select()
        .from(backgroundJobs)
        .where(eq(backgroundJobs.userId, userId))
        .orderBy(desc(backgroundJobs.createdAt))
        .limit(safeLimit);
  return rows.map(mapJobRow);
}

export async function deleteBackgroundJob(jobId: string, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(backgroundJobs)
    .where(and(eq(backgroundJobs.id, jobId), eq(backgroundJobs.userId, userId)))
    .returning({id: backgroundJobs.id});
  return deleted.length > 0;
}

export interface SharedLectureRecord {
  id: string;
  title: string;
  subject: string;
  description: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storedFilename: string;
  uploaderId: string;
  uploaderName: string;
  createdAt: string;
}

export async function saveSharedLecture(params: {
  title: string;
  subject: string;
  description?: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  uploaderId: string;
  uploaderName: string;
}): Promise<SharedLectureRecord> {
  ensureUploadDirsSync();
  const id = crypto.randomUUID();
  const rawExt = path.extname(params.originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const ext = rawExt && rawExt.length <= 10 ? rawExt : '.bin';
  const storedFilename = `shared_${id}${ext}`;
  const targetPath = resolveSafeUploadPath(storedFilename);
  if (!targetPath) throw new Error('Invalid file path');

  await fs.writeFile(targetPath, params.buffer);
  const createdAt = new Date().toISOString();
  const title = params.title.trim() || params.originalName;

  await db.insert(sharedLectures).values({
    id,
    title,
    subject: params.subject || 'عام',
    description: params.description || null,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: params.buffer.length,
    storedFilename,
    uploaderId: params.uploaderId,
    uploaderName: params.uploaderName,
    createdAt,
  });

  return {
    id,
    title,
    subject: params.subject || 'عام',
    description: params.description || null,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: params.buffer.length,
    storedFilename,
    uploaderId: params.uploaderId,
    uploaderName: params.uploaderName,
    createdAt,
  };
}

export async function listSharedLectures(): Promise<SharedLectureRecord[]> {
  const rows = await db
    .select()
    .from(sharedLectures)
    .orderBy(desc(sharedLectures.createdAt));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    subject: r.subject,
    description: r.description ?? null,
    originalName: r.originalName,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    storedFilename: r.storedFilename,
    uploaderId: r.uploaderId,
    uploaderName: r.uploaderName,
    createdAt: r.createdAt,
  }));
}

export async function saveSharedLectureFromFile(params: {
  title: string;
  subject: string;
  description?: string;
  originalName: string;
  mimeType: string;
  tempFilePath: string;
  sizeBytes: number;
  uploaderId: string;
  uploaderName: string;
}): Promise<SharedLectureRecord> {
  ensureUploadDirsSync();
  const id = crypto.randomUUID();
  const rawExt = path.extname(params.originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const ext = rawExt && rawExt.length <= 10 ? rawExt : '.bin';
  const storedFilename = `shared_${id}${ext}`;
  const targetPath = resolveSafeUploadPath(storedFilename);
  if (!targetPath) throw new Error('Invalid file path');

  try {
    await fs.rename(params.tempFilePath, targetPath);
  } catch {
    await fs.copyFile(params.tempFilePath, targetPath);
    await fs.rm(params.tempFilePath, {force: true}).catch(() => {});
  }

  const createdAt = new Date().toISOString();
  const title = params.title.trim() || params.originalName;

  await db.insert(sharedLectures).values({
    id,
    title,
    subject: params.subject || 'عام',
    description: params.description || null,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: params.sizeBytes,
    storedFilename,
    uploaderId: params.uploaderId,
    uploaderName: params.uploaderName,
    createdAt,
  });

  return {
    id,
    title,
    subject: params.subject || 'عام',
    description: params.description || null,
    originalName: params.originalName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: params.sizeBytes,
    storedFilename,
    uploaderId: params.uploaderId,
    uploaderName: params.uploaderName,
    createdAt,
  };
}

export async function getSharedLectureById(id: string): Promise<SharedLectureRecord | null> {
  const rows = await db
    .select()
    .from(sharedLectures)
    .where(eq(sharedLectures.id, id))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    title: r.title,
    subject: r.subject,
    description: r.description ?? null,
    originalName: r.originalName,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    storedFilename: r.storedFilename,
    uploaderId: r.uploaderId,
    uploaderName: r.uploaderName,
    createdAt: r.createdAt,
  };
}

export async function deleteSharedLecture(
  id: string,
  userId: string,
  isAdmin: boolean
): Promise<boolean> {
  const item = await getSharedLectureById(id);
  if (!item) return false;
  if (!isAdmin && item.uploaderId !== userId) {
    throw new Error('غير مصرح لك بحذف هذه المحاضرة.');
  }
  const filePath = resolveSafeUploadPath(item.storedFilename);
  if (filePath) {
    await fs.unlink(filePath).catch(() => {});
  }
  await db.delete(sharedLectures).where(eq(sharedLectures.id, id));
  return true;
}

export interface QuranBookmarkRecord {
  userId: string;
  pageNumber: number;
  surahNumber: number | null;
  surahName: string | null;
  ayahNumber: number | null;
  note: string | null;
  updatedAt: string;
}

export async function getQuranBookmark(userId: string): Promise<QuranBookmarkRecord | null> {
  const rows = await db
    .select()
    .from(quranBookmarks)
    .where(eq(quranBookmarks.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    userId: row.userId,
    pageNumber: Number(row.pageNumber || 1),
    surahNumber: row.surahNumber ?? null,
    surahName: row.surahName ?? null,
    ayahNumber: row.ayahNumber ?? null,
    note: row.note ?? null,
    updatedAt: row.updatedAt,
  };
}

export async function saveQuranBookmark(
  userId: string,
  input: {
    pageNumber: number;
    surahNumber?: number | null;
    surahName?: string | null;
    ayahNumber?: number | null;
    note?: string | null;
  }
): Promise<QuranBookmarkRecord> {
  const pageNumber = Math.max(1, Math.min(604, Math.round(input.pageNumber || 1)));
  const surahNumber =
    typeof input.surahNumber === 'number' && Number.isFinite(input.surahNumber)
      ? Math.max(1, Math.min(114, Math.round(input.surahNumber)))
      : null;
  const surahName =
    typeof input.surahName === 'string' && input.surahName.trim()
      ? input.surahName.trim().slice(0, 80)
      : null;
  const ayahNumber =
    typeof input.ayahNumber === 'number' && Number.isFinite(input.ayahNumber)
      ? Math.max(1, Math.min(286, Math.round(input.ayahNumber)))
      : null;
  const note =
    typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 140) : null;
  const updatedAt = new Date().toISOString();

  await db
    .insert(quranBookmarks)
    .values({
      userId,
      pageNumber,
      surahNumber,
      surahName,
      ayahNumber,
      note,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: quranBookmarks.userId,
      set: {
        pageNumber,
        surahNumber,
        surahName,
        ayahNumber,
        note,
        updatedAt,
      },
    });

  return {
    userId,
    pageNumber,
    surahNumber,
    surahName,
    ayahNumber,
    note,
    updatedAt,
  };
}
