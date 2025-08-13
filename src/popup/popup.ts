/// <reference types="chrome" />
/**
 * Popup script for Copilot UI Improver (Phase 1).
 * Handles quick adjustments for width, typography, visibility, and utilities.
 */

import { isMessage } from '../../shared/messaging.js';

interface Settings { // lightweight local mirror (avoid circular import)
  enableWidthEnhancer: boolean;
  chatWidthMode: "normal" | "wide" | "full" | "custom";
  customWidthValue: string;
  enableLineLengthGuard: boolean;
  maxLineChars: number;

  baseFontSizePx: number;
  lineHeight: number;
  enableCompactMode: boolean;

  enableDistractionHiding: boolean;
  hideSidebar: boolean;
  hideFooter: boolean;
  enableStickyInput: boolean;
  enableMiniPanel: boolean;

  enablePromptCounters: boolean;
  showTokenEstimate: boolean;
  enableCodeBlockTools: boolean;
}

let settings: Settings | null = null;
const q = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T | null;

async function sendMessage<T = any>(msg: any): Promise<T | null> {
  return new Promise((resolve) => {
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

async function load() {
  let resp = await sendMessage<{ settings: Settings | null }>({ type: 'getSettings' });
  settings = resp?.settings ?? null;
  if (!settings) {
    // Fallback: read directly from storage (popup opened on non-matching page / bg not ready)
    try {
      const raw = await new Promise<any>(res => {
        (chrome.storage.sync || chrome.storage.local).get(['settings'], v => res(v?.settings));
      });
      if (raw) {
        settings = raw as Settings;
      }
    } catch {
      // ignore
    }
  }
  if (!settings) {
    renderDisabled("Open a Copilot tab to initialize settings.");
    return;
  }
  bindUI();
  applyToUI();
}

function renderDisabled(reason: string) {
  const body = document.body;
  body.innerHTML = `<p style="font:13px system-ui;padding:12px;max-width:260px;color:#ccc;">${reason}</p>`;
}

function bindUI() {
  // Version
  const verEl = q<HTMLSpanElement>('#version');
  if (verEl) verEl.textContent = (globalThis as any).__VERSION__ || chrome.runtime.getManifest().version;

  // Inputs
  const chatWidthMode = q<HTMLSelectElement>('#chatWidthMode');
  const customWidthValue = q<HTMLInputElement>('#customWidthValue');
  const baseFontSizePx = q<HTMLInputElement>('#baseFontSizePx');
  const lineHeight = q<HTMLInputElement>('#lineHeight');
  const enableCompactMode = q<HTMLInputElement>('#enableCompactMode');

  const enableLineLengthGuard = q<HTMLInputElement>('#enableLineLengthGuard');
  const maxLineChars = q<HTMLInputElement>('#maxLineChars');

  const enableDistractionHiding = q<HTMLInputElement>('#enableDistractionHiding');
  const hideSidebar = q<HTMLInputElement>('#hideSidebar');
  const hideFooter = q<HTMLInputElement>('#hideFooter');
  const enableStickyInput = q<HTMLInputElement>('#enableStickyInput');
  const enableMiniPanel = q<HTMLInputElement>('#enableMiniPanel');

  const enablePromptCounters = q<HTMLInputElement>('#enablePromptCounters');
  const showTokenEstimate = q<HTMLInputElement>('#showTokenEstimate');
  const enableCodeBlockTools = q<HTMLInputElement>('#enableCodeBlockTools');

  const resetDefaults = q<HTMLButtonElement>('#resetDefaults');
  const openOptions = q<HTMLButtonElement>('#openOptions');

  // Width mode change
  chatWidthMode?.addEventListener('change', () => {
    patch({ chatWidthMode: chatWidthMode.value });
    updateVisibility();
  });

  customWidthValue?.addEventListener('change', () => {
    patch({ customWidthValue: customWidthValue.value });
  });

  enableLineLengthGuard?.addEventListener('change', () => {
    patch({ enableLineLengthGuard: enableLineLengthGuard.checked });
    updateVisibility();
  });

  maxLineChars?.addEventListener('change', () => {
    const v = parseInt(maxLineChars.value, 10);
    if (!isNaN(v)) patch({ maxLineChars: v });
  });

  baseFontSizePx?.addEventListener('change', () => {
    const v = parseInt(baseFontSizePx.value, 10);
    if (!isNaN(v)) patch({ baseFontSizePx: v });
  });

  lineHeight?.addEventListener('change', () => {
    const v = parseFloat(lineHeight.value);
    if (!isNaN(v)) patch({ lineHeight: v });
  });

  enableCompactMode?.addEventListener('change', () => {
    patch({ enableCompactMode: enableCompactMode.checked });
  });

  enableDistractionHiding?.addEventListener('change', () => {
    patch({ enableDistractionHiding: enableDistractionHiding.checked });
  });

  hideSidebar?.addEventListener('change', () => {
    patch({ hideSidebar: hideSidebar.checked });
  });

  hideFooter?.addEventListener('change', () => {
    patch({ hideFooter: hideFooter.checked });
  });

  enableStickyInput?.addEventListener('change', () => {
    patch({ enableStickyInput: enableStickyInput.checked });
  });

  enableMiniPanel?.addEventListener('change', () => {
    patch({ enableMiniPanel: enableMiniPanel.checked });
  });

  enablePromptCounters?.addEventListener('change', () => {
    patch({ enablePromptCounters: enablePromptCounters.checked });
  });

  showTokenEstimate?.addEventListener('change', () => {
    patch({ showTokenEstimate: showTokenEstimate.checked });
  });

  enableCodeBlockTools?.addEventListener('change', () => {
    patch({ enableCodeBlockTools: enableCodeBlockTools.checked });
  });

  // Font buttons
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (!t || !t.dataset.act) return;
    if (!settings) return;
    switch (t.dataset.act) {
      case 'font-dec':
        if (settings.baseFontSizePx > 8)
          patch({ baseFontSizePx: settings.baseFontSizePx - 1 });
        break;
      case 'font-inc':
        if (settings.baseFontSizePx < 48)
          patch({ baseFontSizePx: settings.baseFontSizePx + 1 });
        break;
      case 'font-reset':
        patch({ baseFontSizePx: 16 });
        break;
    }
  });

  resetDefaults?.addEventListener('click', async () => {
    await patch({
      chatWidthMode: 'wide',
      customWidthValue: '1400px',
      enableLineLengthGuard: false,
      maxLineChars: 110,
      baseFontSizePx: 16,
      lineHeight: 1.5,
      enableCompactMode: false,
      enableDistractionHiding: false,
      hideSidebar: true,
      hideFooter: true,
      enableStickyInput: true,
      enableMiniPanel: true,
      enablePromptCounters: true,
      showTokenEstimate: false,
      enableCodeBlockTools: true
    });
  });

  openOptions?.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Listen for settings updates from content script (if any)
  chrome.runtime.onMessage.addListener((message) => {
    if (!isMessage(message)) return;
    if (message.type === 'settingsUpdated') {
      settings = message.settings;
      applyToUI();
    }
  });
}

function applyToUI() {
  if (!settings) return;
  (q<HTMLSelectElement>('#chatWidthMode')!.value as any) = settings.chatWidthMode;
  const customWidthValue = q<HTMLInputElement>('#customWidthValue');
  if (customWidthValue) customWidthValue.value = settings.customWidthValue;

  q<HTMLInputElement>('#enableLineLengthGuard')!.checked = settings.enableLineLengthGuard;
  q<HTMLInputElement>('#maxLineChars')!.value = String(settings.maxLineChars);

  q<HTMLInputElement>('#baseFontSizePx')!.value = String(settings.baseFontSizePx);
  q<HTMLInputElement>('#lineHeight')!.value = String(settings.lineHeight);
  q<HTMLInputElement>('#enableCompactMode')!.checked = settings.enableCompactMode;

  q<HTMLInputElement>('#enableDistractionHiding')!.checked = settings.enableDistractionHiding;
  q<HTMLInputElement>('#hideSidebar')!.checked = settings.hideSidebar;
  q<HTMLInputElement>('#hideFooter')!.checked = settings.hideFooter;
  q<HTMLInputElement>('#enableStickyInput')!.checked = settings.enableStickyInput;
  q<HTMLInputElement>('#enableMiniPanel')!.checked = settings.enableMiniPanel;

  q<HTMLInputElement>('#enablePromptCounters')!.checked = settings.enablePromptCounters;
  q<HTMLInputElement>('#showTokenEstimate')!.checked = settings.showTokenEstimate;
  q<HTMLInputElement>('#enableCodeBlockTools')!.checked = settings.enableCodeBlockTools;

  updateVisibility();
}

function updateVisibility() {
  if (!settings) return;
  const customWidthRow = q<HTMLLabelElement>('#customWidthRow');
  const lineCharsRow = q<HTMLLabelElement>('#lineCharsRow');
  if (customWidthRow) customWidthRow.classList.toggle('active', settings.chatWidthMode === 'custom');
  if (lineCharsRow) lineCharsRow.classList.toggle('active', settings.enableLineLengthGuard);
}

let patchPending: Record<string, unknown> | null = null;
let patchTimer: number | null = null;
function patch(partial: Record<string, unknown>) {
  patchPending = { ...(patchPending || {}), ...partial };
  if (patchTimer) window.clearTimeout(patchTimer);
  patchTimer = window.setTimeout(async () => {
    const toSend = patchPending!;
    patchPending = null;
    try {
      const resp = await sendMessage<{ settings: Settings }>({
        type: 'applyPartialSettings',
        patch: toSend
      });
      if (resp && (resp as any).settings) {
        settings = (resp as any).settings;
        applyToUI();
      }
    } catch {
      // swallow
    }
  }, 120);
}

document.addEventListener('DOMContentLoaded', () => {
  load().catch(() => renderDisabled('Failed to initialize.'));
});
