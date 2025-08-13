/// <reference types="chrome" />
import { defaultSettings, migrateSettings, Settings } from './schema.js';

/**
 * Abstraction over chrome.storage with sync fallback.
 */

const SYNC_AVAILABLE_KEY = '__sync_available__';
let syncAvailable: boolean | null = null;

async function detectSync(): Promise<boolean> {
  if (syncAvailable !== null) return syncAvailable;
  if (!chrome?.storage?.sync) {
    syncAvailable = false;
    return syncAvailable;
  }
  try {
    const testKey = SYNC_AVAILABLE_KEY + Date.now();
    await chrome.storage.sync.set({ [testKey]: 1 });
    await chrome.storage.sync.remove(testKey);
    syncAvailable = true;
  } catch {
    syncAvailable = false;
  }
  return syncAvailable;
}

const SETTINGS_KEY = 'settings';

export async function loadSettings(): Promise<Settings> {
  const useSync = await detectSync();
  const area = useSync ? chrome.storage.sync : chrome.storage.local;
  return new Promise(resolve => {
    area.get([SETTINGS_KEY], (items: Record<string, unknown>) => {
      const raw = items[SETTINGS_KEY] as Partial<Settings> | undefined;
      resolve(migrateSettings(raw));
    });
  });
}

export async function saveSettings(settings: Settings): Promise<void> {
  const useSync = await detectSync();
  const area = useSync ? chrome.storage.sync : chrome.storage.local;
  return new Promise(resolve => {
    area.set({ [SETTINGS_KEY]: settings }, () => resolve());
  });
}

type Listener = (settings: Settings) => void;
const listeners = new Set<Listener>();

export function onSettingsChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Listen to chrome storage changes (sync or local).
 * We accept updates from whichever area is used.
 */
chrome.storage.onChanged.addListener((changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
  if (areaName !== 'sync' && areaName !== 'local') return;
  if (!changes[SETTINGS_KEY]) return;
  const newVal = changes[SETTINGS_KEY].newValue as Settings | undefined;
  if (!newVal) return;
  const migrated = migrateSettings(newVal);
  for (const l of listeners) {
    try {
      l(migrated);
    } catch (e) {
      // swallow
    }
  }
});

/**
 * Partial update convenience.
 */
export async function patchSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const merged: Settings = { ...current, ...patch };
  await saveSettings(merged);
  return merged;
}

/**
 * Reset to defaults.
 */
export async function resetSettings(): Promise<Settings> {
  await saveSettings({ ...defaultSettings });
  return { ...defaultSettings };
}
