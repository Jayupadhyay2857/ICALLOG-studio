import { MASTER_ENTERTAINMENT_CATALOG, MASTER_CHARACTER_REPOSITORY } from './entertainmentAggregator.ts';

/**
 * Central Permissions & Auto-Start Manager
 * Auto-starts access permissions when the app launches (Storage, Hardware Acceleration, WebGL, Audio/Video readiness)
 * and auto-syncs all cartoons, anime, movies, series, and character profiles so no content is ever missed.
 */

export type ConsentChoice = 'allow_all' | 'allow_selected' | 'deny' | null;

export interface AppPermissions {
  essential: boolean; // LocalStorage & Session
  storage: boolean; // IndexedDB & persistent offline vault
  gpuHardware: boolean; // WebGL & GPU acceleration
  analytics: boolean; // Performance telemetry
  microphone: boolean; // Microphone access
  camera: boolean; // Camera access
  mediaDevices: boolean; // Legacy combined Camera & Mic flag
  location: boolean; // Geolocation
  notifications: boolean; // Web Push
  autoStartAccess: boolean; // Auto-activate non-sensitive engine readiness on start
  consentChoice?: ConsentChoice; // User's explicit cookie-style choice
  hasConsented: boolean; // User has confirmed via Allow / Allow Selected / Deny
}

export const PERMISSIONS_STORAGE_KEY = 'icallog_cookie_permissions_v1';
export const CONSENT_CHOICE_KEY = 'icallog_access_consent_choice_v2';
export const AUTO_START_KEY = 'icallog_auto_start_permissions_v1';

export function getDefaultPermissions(): AppPermissions {
  return {
    essential: true,
    storage: true,
    gpuHardware: true,
    analytics: false,
    microphone: false,
    camera: false,
    mediaDevices: false,
    location: false,
    notifications: false,
    autoStartAccess: false,
    consentChoice: null,
    hasConsented: false,
  };
}

export function getStoredPermissions(): AppPermissions {
  if (typeof window === 'undefined') return getDefaultPermissions();
  try {
    const saved = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    const choice = (localStorage.getItem(CONSENT_CHOICE_KEY) as ConsentChoice) || null;
    if (saved) {
      const parsed = JSON.parse(saved);
      const mic = parsed.microphone ?? parsed.mediaDevices ?? false;
      const cam = parsed.camera ?? parsed.mediaDevices ?? false;
      return {
        ...getDefaultPermissions(),
        ...parsed,
        microphone: mic,
        camera: cam,
        mediaDevices: Boolean(mic || cam),
        consentChoice: choice || parsed.consentChoice || null,
        hasConsented: Boolean(choice || parsed.consentChoice),
      };
    }
  } catch {
    // fallback
  }
  return getDefaultPermissions();
}

export function savePermissions(perms: AppPermissions): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized: AppPermissions = {
      ...perms,
      mediaDevices: Boolean(perms.microphone || perms.camera || perms.mediaDevices),
    };
    localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(normalized));
    if (normalized.consentChoice) {
      localStorage.setItem(CONSENT_CHOICE_KEY, normalized.consentChoice);
    }
    localStorage.setItem(AUTO_START_KEY, normalized.autoStartAccess ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('app:permissions-changed', { detail: normalized }));
  } catch {
    // ignore
  }
}

/**
 * Auto-sync all cartoons, anime, OTT series, movies, and character profiles into localStorage
 * so that all old and new entertainment items are always available offline and on mobile.
 */
export function autoSyncAllEntertainmentAndCartoons(): void {
  if (typeof window === 'undefined') return;
  try {
    const existingCatalog = localStorage.getItem('icallog_entertainment_catalog_v1');
    if (!existingCatalog || JSON.parse(existingCatalog).length < MASTER_ENTERTAINMENT_CATALOG.length) {
      localStorage.setItem('icallog_entertainment_catalog_v1', JSON.stringify(MASTER_ENTERTAINMENT_CATALOG));
    }
    const existingRepo = localStorage.getItem('icallog_character_repo_saved_v1');
    if (!existingRepo || JSON.parse(existingRepo).length < MASTER_CHARACTER_REPOSITORY.length) {
      localStorage.setItem('icallog_character_repo_saved_v1', JSON.stringify(MASTER_CHARACTER_REPOSITORY));
    }
    window.dispatchEvent(new CustomEvent('icallog_entertainment_auto_synced', { detail: { count: MASTER_ENTERTAINMENT_CATALOG.length } }));
  } catch (err) {
    console.warn('Auto-sync entertainment error:', err);
  }
}

/**
 * Initialize essential app readiness on startup without overriding the user's
 * cookie/access consent choice (Allow / Allow Selected / Deny).
 */
export async function autoInitializeAppAccess(): Promise<AppPermissions> {
  const current = getStoredPermissions();

  // 1. Prime essential local storage timestamp
  try {
    localStorage.setItem('icallog_boot_timestamp', Date.now().toString());
  } catch (e) {
    console.warn('LocalStorage priming issue:', e);
  }

  // 2. Sync offline catalog metadata
  autoSyncAllEntertainmentAndCartoons();

  // 3. Check WebGL capability silently if GPU acceleration is enabled
  if (current.gpuHardware && typeof document !== 'undefined') {
    try {
      const testCanvas = document.createElement('canvas');
      testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    } catch (e) {
      console.warn('WebGL init check:', e);
    }
  }

  return current;
}
