/// <reference types="chrome" />
/**
 * Advanced Options Page controller.
 * Provides full access to all settings, import/export, custom CSS, themes, accessibility, utilities.
 */

import { isMessage } from '../../shared/messaging.js';

interface Settings {
  enableWidthEnhancer: boolean;
  chatWidthMode: "normal" | "wide" | "full" | "custom";
  customWidthValue: string;
  enableLineLengthGuard: boolean;
  maxLineChars: number;

  baseFontSizePx: number;
  lineHeight: number;
  enableCompactMode: boolean;
  enableStickyInput: boolean;
  enableMiniPanel: boolean;

  enableDistractionHiding: boolean;
  hideSidebar: boolean;
  hideFooter: boolean;

  enableCodeBlockTools: boolean;
  codeBlockAutoExpand: boolean;
  enableAutoExpandAnswers: boolean;

  enablePromptCounters: boolean;
  showTokenEstimate: boolean;

  enableExport: boolean;
  exportIncludeTimestamps: boolean;

  enableConversationUtilities: boolean;

  enableThemeTweaks: boolean;
  theme: "system" | "lightPlus" | "dim" | "darkHC" | "custom";
  customCSS: string;

  enableAccessibility: boolean;
  highContrast: boolean;
  dyslexicFont: boolean;

  lastVersion: string;
}

type PartialSettings = Partial<Settings>;

let settings: Settings | null = null;
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T | null;
const $$ = (sel: string) => Array.from(document.querySelectorAll(sel));

async function sendMessage<T = any>(msg: any): Promise<T | null> {
  return new Promise(resolve => {
    try {
      chrome.runtime.sendMessage(msg, (resp) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(resp as T);
      });
    } catch {
      resolve(null);
    }
  });
}

async function loadSettingsFull() {
  let resp = await sendMessage<{ settings: Settings | null }>({ type: 'getSettings' });
  settings = resp?.settings ?? null;

  if (!settings) {
    // Direct storage fallback (service worker not awake or no content script yet)
    try {
      const raw = await new Promise<any>(res => {
        (chrome.storage.sync || chrome.storage.local).get(['settings'], v => res(v?.settings));
      });
      if (raw) settings = raw as Settings;
    } catch {
      // ignore
    }
  }

  if (!settings) {
    renderError("Open a Copilot tab to initialize settings.");
    return;
  }
  wireUI();
  applyToUI();
}

function renderError(msg: string) {
  document.body.innerHTML = `<div style="padding:24px;font:14px system-ui;color:#ccc;">${msg}</div>`;
}

function wireUI() {
  // Version / build meta
  $('#version')!.textContent =
    (globalThis as any).__VERSION__ ||
    chrome.runtime.getManifest().version;

  const buildMeta = $('#buildMeta');
  if (buildMeta) {
    buildMeta.textContent =
      `Version: ${(globalThis as any).__VERSION__ || chrome.runtime.getManifest().version} • Built: ${(globalThis as any).__BUILD_TIME__ || 'N/A'}`;
  }

  // General change bindings
  bindSelect('#chatWidthMode', v => patch({ chatWidthMode: v as Settings['chatWidthMode'] }));
  bindInput('#customWidthValue', v => patch({ customWidthValue: v }));
  bindCheckbox('#enableLineLengthGuard', v => patch({ enableLineLengthGuard: v }));
  bindNumber('#maxLineChars', v => patch({ maxLineChars: v }));

  bindNumber('#baseFontSizePx', v => patch({ baseFontSizePx: v }));
  bindNumber('#lineHeight', v => patch({ lineHeight: v }));
  bindCheckbox('#enableCompactMode', v => patch({ enableCompactMode: v }));
  bindCheckbox('#enableStickyInput', v => patch({ enableStickyInput: v }));
  bindCheckbox('#enableMiniPanel', v => patch({ enableMiniPanel: v }));

  bindCheckbox('#enableDistractionHiding', v => patch({ enableDistractionHiding: v }));
  bindCheckbox('#hideSidebar', v => patch({ hideSidebar: v }));
  bindCheckbox('#hideFooter', v => patch({ hideFooter: v }));

  bindCheckbox('#enableCodeBlockTools', v => patch({ enableCodeBlockTools: v }));
  bindCheckbox('#codeBlockAutoExpand', v => patch({ codeBlockAutoExpand: v }));
  bindCheckbox('#enableAutoExpandAnswers', v => patch({ enableAutoExpandAnswers: v }));

  bindCheckbox('#enablePromptCounters', v => patch({ enablePromptCounters: v }));
  bindCheckbox('#showTokenEstimate', v => patch({ showTokenEstimate: v }));

  bindCheckbox('#enableExport', v => patch({ enableExport: v }));
  bindCheckbox('#exportIncludeTimestamps', v => patch({ exportIncludeTimestamps: v }));
  bindCheckbox('#enableConversationUtilities', v => patch({ enableConversationUtilities: v }));

  bindCheckbox('#enableThemeTweaks', v => patch({ enableThemeTweaks: v }));
  bindSelect('#theme', v => patch({ theme: v as Settings['theme'] }));

  bindCheckbox('#enableAccessibility', v => patch({ enableAccessibility: v }));
  bindCheckbox('#highContrast', v => patch({ highContrast: v }));
  bindCheckbox('#dyslexicFont', v => patch({ dyslexicFont: v }));

  // Font buttons
  document.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (!t || !t.dataset.act) return;
    if (!settings) return;
    switch (t.dataset.act) {
      case 'font-dec':
        if (settings.baseFontSizePx > 8) patch({ baseFontSizePx: settings.baseFontSizePx - 1 });
        break;
      case 'font-inc':
        if (settings.baseFontSizePx < 48) patch({ baseFontSizePx: settings.baseFontSizePx + 1 });
        break;
      case 'font-reset':
        patch({ baseFontSizePx: 16 });
        break;
    }
  });

  // Custom CSS apply
  $('#applyCustomCSS')?.addEventListener('click', () => {
    const css = ( $('#customCSS') as HTMLTextAreaElement )?.value || '';
    patch({ customCSS: css });
    toast('Custom CSS saved.');
  });

  // Import/export/reset
  $('#exportSettings')?.addEventListener('click', exportSettings);
  $('#resetAll')?.addEventListener('click', resetAll);
  $('#importFile')?.addEventListener('change', importSettings);

  // Listen for settings updates
  chrome.runtime.onMessage.addListener(msg => {
    if (!isMessage(msg)) return;
    if (msg.type === 'settingsUpdated') {
      settings = msg.settings;
      applyToUI();
    }
  });
}

function bindCheckbox(sel: string, fn: (v: boolean) => void) {
  $(sel)?.addEventListener('change', e => {
    const el = e.currentTarget as HTMLInputElement;
    fn(el.checked);
  });
}

function bindInput(sel: string, fn: (v: string) => void) {
  $(sel)?.addEventListener('change', e => {
    const el = e.currentTarget as HTMLInputElement;
    fn(el.value);
  });
}

function bindNumber(sel: string, fn: (v: number) => void) {
  $(sel)?.addEventListener('change', e => {
    const el = e.currentTarget as HTMLInputElement;
    const v = parseFloat(el.value);
    if (!isNaN(v)) fn(v);
  });
}

function bindSelect(sel: string, fn: (v: string) => void) {
  $(sel)?.addEventListener('change', e => {
    const el = e.currentTarget as HTMLSelectElement;
    fn(el.value);
  });
}

function applyToUI() {
  if (!settings) return;
  setSelect('#chatWidthMode', settings.chatWidthMode);
  setValue('#customWidthValue', settings.customWidthValue);
  setChecked('#enableLineLengthGuard', settings.enableLineLengthGuard);
  setValue('#maxLineChars', String(settings.maxLineChars));

  setValue('#baseFontSizePx', String(settings.baseFontSizePx));
  setValue('#lineHeight', String(settings.lineHeight));
  setChecked('#enableCompactMode', settings.enableCompactMode);
  setChecked('#enableStickyInput', settings.enableStickyInput);
  setChecked('#enableMiniPanel', settings.enableMiniPanel);

  setChecked('#enableDistractionHiding', settings.enableDistractionHiding);
  setChecked('#hideSidebar', settings.hideSidebar);
  setChecked('#hideFooter', settings.hideFooter);

  setChecked('#enableCodeBlockTools', settings.enableCodeBlockTools);
  setChecked('#codeBlockAutoExpand', settings.codeBlockAutoExpand);
  setChecked('#enableAutoExpandAnswers', settings.enableAutoExpandAnswers);

  setChecked('#enablePromptCounters', settings.enablePromptCounters);
  setChecked('#showTokenEstimate', settings.showTokenEstimate);

  setChecked('#enableExport', settings.enableExport);
  setChecked('#exportIncludeTimestamps', settings.exportIncludeTimestamps);
  setChecked('#enableConversationUtilities', settings.enableConversationUtilities);

  setChecked('#enableThemeTweaks', settings.enableThemeTweaks);
  setSelect('#theme', settings.theme);

  setChecked('#enableAccessibility', settings.enableAccessibility);
  setChecked('#highContrast', settings.highContrast);
  setChecked('#dyslexicFont', settings.dyslexicFont);

  const cssEl = $('#customCSS') as HTMLTextAreaElement | null;
  if (cssEl && cssEl.value !== settings.customCSS) cssEl.value = settings.customCSS;

  reflectVisibility();
}

function reflectVisibility() {
  if (!settings) return;
  const rowCustomWidth = $('#rowCustomWidth');
  if (rowCustomWidth) rowCustomWidth.style.display = settings.chatWidthMode === 'custom' ? '' : 'none';
  const rowLineChars = $('#rowLineChars');
  if (rowLineChars) rowLineChars.style.display = settings.enableLineLengthGuard ? '' : 'none';
  const customCSSBlock = $('#customCSSBlock') as HTMLElement;
  if (customCSSBlock) customCSSBlock.style.display =
    settings.enableThemeTweaks && settings.theme === 'custom' ? 'flex' : 'none';
}

function setChecked(sel: string, v: boolean) {
  const el = $(sel) as HTMLInputElement | null;
  if (el) el.checked = v;
}

function setValue(sel: string, v: string) {
  const el = $(sel) as HTMLInputElement | HTMLTextAreaElement | null;
  if (el) el.value = v;
}

function setSelect(sel: string, v: string) {
  const el = $(sel) as HTMLSelectElement | null;
  if (el) el.value = v;
}

let patchBuffer: PartialSettings | null = null;
let patchTimer: number | null = null;

function patch(p: PartialSettings) {
  patchBuffer = { ...(patchBuffer || {}), ...p };
  if (patchTimer) window.clearTimeout(patchTimer);
  patchTimer = window.setTimeout(async () => {
    const send = patchBuffer!;
    patchBuffer = null;
    try {
      const resp = await sendMessage<{ settings: Settings }>({
        type: 'applyPartialSettings',
        patch: send
      });
      if (resp && (resp as any).settings) {
        settings = (resp as any).settings;
        applyToUI();
      }
    } catch {
      toast('Failed to save changes.');
    }
  }, 120);
}

function exportSettings() {
  if (!settings) return;
  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = 'copilot-ui-improver-settings.json';
  a.href = URL.createObjectURL(blob);
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Settings exported.');
}

function importSettings(ev: Event) {
  const input = ev.currentTarget as HTMLInputElement;
  if (!input.files || !input.files.length) return;
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (typeof data !== 'object') throw new Error('Invalid');
      patch(data);
      toast('Settings imported (saved shortly).');
    } catch {
      toast('Invalid settings file.');
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

async function resetAll() {
  if (!confirm('Reset all settings to defaults?')) return;
  // We only reset a subset; the rest will be defaulted by migration if omitted
  patch({
    chatWidthMode: 'wide',
    customWidthValue: '1400px',
    enableLineLengthGuard: false,
    maxLineChars: 110,
    baseFontSizePx: 16,
    lineHeight: 1.5,
    enableCompactMode: false,
    enableStickyInput: true,
    enableMiniPanel: true,
    enableDistractionHiding: false,
    hideSidebar: true,
    hideFooter: true,
    enableCodeBlockTools: true,
    codeBlockAutoExpand: true,
    enableAutoExpandAnswers: true,
    enablePromptCounters: true,
    showTokenEstimate: false,
    enableExport: true,
    exportIncludeTimestamps: true,
    enableConversationUtilities: true,
    enableThemeTweaks: true,
    theme: 'system',
    customCSS: '',
    enableAccessibility: false,
    highContrast: false,
    dyslexicFont: false
  });
  toast('Defaults restored (saving).');
}

let toastTimer: number | null = null;
function toast(msg: string) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el?.classList.remove('show');
  }, 2600);
}

document.addEventListener('change', (e) => {
  // Recompute dynamic visibility after any change
  reflectVisibility();
});

document.addEventListener('DOMContentLoaded', () => {
  loadSettingsFull().catch(() => renderError('Initialization failed.'));
});
