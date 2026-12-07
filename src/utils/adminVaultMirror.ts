import {safeReadJson} from './apiClient';
import type {VaultExportEnvelope} from './firebaseVaultSync';

const MIRROR_STORAGE_KEY = 'eha_admin_vault_mirror_v1';
const IDB_NAME = 'eha_vault_mirror_db';
const IDB_STORE = 'vault_store';

type ApiFetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function readIdbMirror(): Promise<VaultExportEnvelope | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(MIRROR_STORAGE_KEY);
          getReq.onsuccess = () => {
            db.close();
            resolve((getReq.result as VaultExportEnvelope) || null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIdbMirror(vault: VaultExportEnvelope): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(vault, MIRROR_STORAGE_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readLocalStorageMirror(): VaultExportEnvelope | null {
  try {
    const raw = window.localStorage.getItem(MIRROR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VaultExportEnvelope;
    if (parsed && Array.isArray(parsed.users)) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeLocalStorageMirror(vault: VaultExportEnvelope): void {
  try {
    window.localStorage.setItem(MIRROR_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // ignore quota errors
  }
}

export async function saveAdminVaultMirror(apiFetchFn: ApiFetchFn): Promise<void> {
  try {
    const res = await apiFetchFn('/api/admin/vault/export');
    if (!res.ok) return;
    const data = await safeReadJson<{vault?: VaultExportEnvelope}>(res);
    if (!data.vault || !Array.isArray(data.vault.users)) return;
    writeLocalStorageMirror(data.vault);
    await writeIdbMirror(data.vault);
  } catch {
    // non-fatal local mirror save error
  }
}

export async function removeUserFromAdminMirror(userId: string): Promise<void> {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const [lsMirror, idbMirror] = await Promise.all([
      Promise.resolve(readLocalStorageMirror()),
      readIdbMirror(),
    ]);
    if (lsMirror && Array.isArray(lsMirror.users)) {
      const nextLs = {
        ...lsMirror,
        users: lsMirror.users.filter((u) => u.id !== userId),
      };
      writeLocalStorageMirror(nextLs);
    }
    if (idbMirror && Array.isArray(idbMirror.users)) {
      const nextIdb = {
        ...idbMirror,
        users: idbMirror.users.filter((u) => u.id !== userId),
      };
      await writeIdbMirror(nextIdb);
    }
  } catch {
    // non-fatal mirror delete error
  }
}

export async function restoreAdminVaultMirrorIfNeeded(apiFetchFn: ApiFetchFn): Promise<{
  restoredUsers: number;
  restoredFeatures: number;
  addedUserNames: string[];
}> {
  try {
    const [lsMirror, idbMirror, serverRes] = await Promise.all([
      Promise.resolve(readLocalStorageMirror()),
      readIdbMirror(),
      apiFetchFn('/api/admin/vault/export'),
    ]);

    const mirror =
      (idbMirror && Array.isArray(idbMirror.users) && (!lsMirror || idbMirror.users.length >= lsMirror.users.length)
        ? idbMirror
        : lsMirror) || null;

    if (!mirror || !Array.isArray(mirror.users) || mirror.users.length === 0) {
      if (serverRes.ok) {
        const sData = await safeReadJson<{vault?: VaultExportEnvelope}>(serverRes);
        if (sData.vault) {
          writeLocalStorageMirror(sData.vault);
          await writeIdbMirror(sData.vault);
        }
      }
      return {restoredUsers: 0, restoredFeatures: 0, addedUserNames: []};
    }

    let serverVault: VaultExportEnvelope | null = null;
    if (serverRes.ok) {
      const sData = await safeReadJson<{vault?: VaultExportEnvelope}>(serverRes);
      serverVault = sData.vault || null;
    }

    const serverHasData = Boolean(serverVault && serverVault.users.length > 1);
    if (serverHasData && serverVault) {
      // Cloud SQL PostgreSQL is authoritative across all browsers & deployments
      writeLocalStorageMirror(serverVault);
      await writeIdbMirror(serverVault);
      return {restoredUsers: 0, restoredFeatures: 0, addedUserNames: []};
    }

    const serverUserIds = new Set(serverVault?.users.map((u) => u.id) || []);
    const serverEmails = new Set(serverVault?.users.map((u) => u.email.toLowerCase()) || []);
    const serverFeatureIds = new Set((serverVault?.features || []).map((f) => f.id));

    const missingUsers = mirror.users.filter(
      (u) => !serverUserIds.has(u.id) && !serverEmails.has(u.email.toLowerCase())
    );
    const missingFeatures = (mirror.features || []).filter(
      (f) => !serverFeatureIds.has(f.id)
    );

    if (missingUsers.length > 0 || missingFeatures.length > 0) {
      const importRes = await apiFetchFn('/api/admin/vault/import', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({vault: mirror}),
      });
      if (importRes.ok) {
        const imported = await safeReadJson<{
          restoredUsers?: number;
          restoredFeatures?: number;
          addedUserNames?: string[];
        }>(importRes);
        await saveAdminVaultMirror(apiFetchFn);
        const addedUserNames = Array.isArray(imported.addedUserNames)
          ? imported.addedUserNames
          : [];
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('eha:vault-synced', {detail: {addedUserNames}})
          );
        }
        return {
          restoredUsers: Number(imported.restoredUsers || missingUsers.length),
          restoredFeatures: Number(imported.restoredFeatures || missingFeatures.length),
          addedUserNames,
        };
      }
    } else if (serverVault) {
      writeLocalStorageMirror(serverVault);
      await writeIdbMirror(serverVault);
    }
  } catch {
    // non-fatal mirror restore
  }
  return {restoredUsers: 0, restoredFeatures: 0, addedUserNames: []};
}
