/// <reference types="chrome" />
/**
 * Core content script for Copilot UI Improver (Phase 1).
 * Responsibilities:
 *  - Load & apply settings (width, font size, line height).
 *  - MutationObserver to keep width container enforced.
 *  - Provide mini floating panel (Phase 1 basic controls).
 *  - Apply body attribute flags & CSS variables.
 *  - Optional prompt counters scaffold.
 */

import { loadSettings, onSettingsChanged, patchSettings } from '../../shared/storage.js';
import { Settings } from '../../shared/schema.js';
import { isMessage } from '../../shared/messaging.js';

let currentSettings: Settings | null = null;
let initialized = false;
let observer: MutationObserver | null = null;

const CHAT_BOUNDARY_CLASS = 'copilot-ui-improver-chat-boundary';
const BODY_FLAG = 'data-copilot-ui-enhanced';
const MINI_PANEL_ID = 'copilot-ui-mini-panel';
const PROMPT_COUNTERS_ID = 'copilot-ui-prompt-counters';
const CHAT_SELECTOR = '.max-w-chat';

const COPILOT_LOG_PREFIX = '[CopilotUI]';
const log = (...args: any[]) => {
  try { console.log(COPILOT_LOG_PREFIX, ...args); } catch {}
};

log('Content script loaded at', location.href);

async function init() {
  if (initialized) return;
  initialized = true;
  log('init() start');

  currentSettings = await loadSettings();
  log('Settings loaded', currentSettings);
  applySettings(currentSettings);
  log('Initial applySettings complete');

  // Listen for settings changes
  onSettingsChanged((s) => {
    currentSettings = s;
    applySettings(s);
  });

  // Observe DOM changes to re-mark chat container
  setupObserver();

  // Inject mini panel if enabled
  ensureMiniPanel();

  // Prompt counters
  setupPromptCounters();
}

function applySettings(s: Settings) {
  const body = document.body;
  if (!body) return;

  body.setAttribute(BODY_FLAG, '1');
  log('applySettings()', {
    widthEnhancer: s.enableWidthEnhancer,
    chatWidthMode: s.chatWidthMode,
    customWidthValue: s.customWidthValue,
    fontSize: s.baseFontSizePx,
    lineHeight: s.lineHeight
  });

  // Base CSS variables
  if (s.enableFontAdjust) {
    setRootVar('--copilot-base-font-size', `${s.baseFontSizePx}px`);
  }
  if (s.enableLineHeightAdjust) {
    setRootVar('--copilot-line-height', `${s.lineHeight}`);
  }

  // Width mode
  if (s.enableWidthEnhancer) {
    let widthValue: string;
    switch (s.chatWidthMode) {
      case 'normal':
        widthValue = '900px';
        break;
      case 'wide':
        widthValue = '1200px';
        break;
      case 'full':
        widthValue = '100%';
        break;
      case 'custom':
        widthValue = s.customWidthValue || '1400px';
        break;
      default:
        widthValue = '1200px';
    }
    setRootVar('--copilot-chat-max-width', widthValue);
    markChatContainer();
  }

  // Compact mode
  toggleClass(body, 'copilot-ui-compact', s.enableCompactMode);

  // Sticky input
  toggleClass(body, 'copilot-ui-sticky-input', s.enableStickyInput);

  // Distraction hiding
  toggleClass(body, 'copilot-ui-hide-sidebar', s.enableDistractionHiding && s.hideSidebar);
  toggleClass(body, 'copilot-ui-hide-footer', s.enableDistractionHiding && s.hideFooter);

  // Line length
  if (s.enableLineLengthGuard) {
    toggleClass(body, 'copilot-ui-linelength', true);
    setRootVar('--copilot-paragraph-max-width', `${s.maxLineChars}ch`);
  } else {
    toggleClass(body, 'copilot-ui-linelength', false);
    setRootVar('--copilot-paragraph-max-width', 'none');
  }

  // Accessibility
  toggleClass(body, 'copilot-ui-high-contrast', s.enableAccessibility && s.highContrast);

  // Theme placeholder
  if (s.enableThemeTweaks) {
    body.dataset.copilotTheme = s.theme;
  } else {
    delete body.dataset.copilotTheme;
  }

  // Custom CSS & dyslexic font
  applyCustomCSS(s.customCSS || '');
  if (s.enableAccessibility && s.dyslexicFont) {
    document.documentElement.classList.add('copilot-ui-dyslexic-font');
    injectDyslexicFontFallback();
  } else {
    document.documentElement.classList.remove('copilot-ui-dyslexic-font');
  }

  // Mini panel visibility
  const panel = document.getElementById(MINI_PANEL_ID);
  if (panel) panel.toggleAttribute('hidden', !s.enableMiniPanel);

  // Update mini panel UI state (font size, width mode)
  updateMiniPanelState();

  // Prompt counters enablement
  const counters = document.getElementById(PROMPT_COUNTERS_ID);
  if (counters) counters.toggleAttribute('hidden', !s.enablePromptCounters);
}

function setRootVar(name: string, value: string) {
  document.documentElement.style.setProperty(name, value);
}

function toggleClass(el: Element, className: string, on: boolean) {
  el.classList.toggle(className, !!on);
}

function markChatContainer() {
  const body = document.body;
  if (!body) return;
  log('markChatContainer() invoked');

  // Attempt explicit known selector first
  let target = document.querySelector(CHAT_SELECTOR) as HTMLElement | null;

  // Fallback heuristic if explicit selector not found
  if (!target) {
    // Try any element with class max-w-chat close to composer height var reference
    target = document.querySelector('.max-w-chat.w.full, .max-w-chat.w-full') as HTMLElement | null;
  }
  if (!target) {
    // Very last resort: previous heuristic (reduced)
    let best: HTMLElement | null = null;
    let bestScore = 0;
    for (const el of Array.from(document.querySelectorAll('div'))) {
      const pCount = el.querySelectorAll('p').length;
      if (pCount > 12) {
        const rect = el.getBoundingClientRect();
        const score = pCount * 8 - Math.abs(window.innerWidth / 2 - (rect.left + rect.width / 2));
        if (score > bestScore) {
          bestScore = score;
          best = el as HTMLElement;
        }
      }
    }
    target = best;
  }

  if (!target) { log('markChatContainer: no target found'); return; }

  // Remove class from previous containers if any
  document.querySelectorAll('.' + CHAT_BOUNDARY_CLASS).forEach(el => {
    if (el !== target) el.classList.remove(CHAT_BOUNDARY_CLASS);
  });

  target.classList.add(CHAT_BOUNDARY_CLASS);
  log('markChatContainer: target assigned', {
    node: target.tagName,
    classes: target.className
  });

  // Apply inline width if variable already set
  const maxW = getComputedStyle(document.documentElement).getPropertyValue('--copilot-chat-max-width').trim();
  if (maxW) {
    (target as HTMLElement).style.maxWidth = maxW;
    (target as HTMLElement).style.marginInline = 'auto';
    log('Applied max width', maxW);
  } else {
    log('No --copilot-chat-max-width var yet');
  }
}

function setupObserver() {
  if (observer) return;
  observer = new MutationObserver((_muts) => {
    log('observer tick');
    if (currentSettings?.enableWidthEnhancer) {
      markChatContainer();
    }
    if (currentSettings?.enableCodeBlockTools) {
      enhanceCodeBlocks();
    }
    if (currentSettings?.enableAutoExpandAnswers) {
      autoExpandAnswers();
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true
  });
}

function applyCustomCSS(css: string) {
  const id = 'copilot-ui-custom-css';
  let tag = document.getElementById(id) as HTMLStyleElement | null;
  if (!css) {
    if (tag) tag.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('style');
    tag.id = id;
    document.documentElement.appendChild(tag);
  }
  tag.textContent = `/* custom user css */\n${css}`;
}

function injectDyslexicFontFallback() {
  const id = 'copilot-ui-dyslexic-style';
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `
  .copilot-ui-dyslexic-font body,
  .copilot-ui-dyslexic-font [data-copilot-ui-enhanced="1"] {
    font-family: "OpenDyslexic", "OpenDyslexic3", system-ui, sans-serif !important;
    letter-spacing: 0.3px;
  }`;
  document.documentElement.appendChild(style);
}

function autoExpandAnswers() {
  // Heuristic: click truncated / show more buttons once.
  const buttons = Array.from(document.querySelectorAll('button'))
    .filter(b => /more|expand|show all/i.test(b.textContent || ''));
  buttons.forEach(btn => {
    if ((btn as any)._copilotExpanded) return;
    (btn as any)._copilotExpanded = true;
    btn.click();
  });
}

function ensureMiniPanel() {
  if (document.getElementById(MINI_PANEL_ID)) return;
  const div = document.createElement('div');
  div.id = MINI_PANEL_ID;
  div.innerHTML = `
    <button data-act="font-dec" title="Decrease font">A-</button>
    <button data-act="font-inc" title="Increase font">A+</button>
    <button data-act="font-reset" title="Reset font size">A0</button>
    <button data-act="cycle-width" title="Cycle width mode">↔</button>
  `;
  div.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (!t || !t.dataset.act) return;
    if (!currentSettings) return;
    switch (t.dataset.act) {
      case 'font-dec':
        if (currentSettings.baseFontSizePx > 8)
          await patchSettings({ baseFontSizePx: currentSettings.baseFontSizePx - 1 });
        break;
      case 'font-inc':
        if (currentSettings.baseFontSizePx < 48)
          await patchSettings({ baseFontSizePx: currentSettings.baseFontSizePx + 1 });
        break;
      case 'font-reset':
        await patchSettings({ baseFontSizePx: 16 });
        break;
      case 'cycle-width': {
        const order: Settings['chatWidthMode'][] = ['normal', 'wide', 'full', 'custom'];
        const idx = order.indexOf(currentSettings.chatWidthMode);
        const next = order[(idx + 1) % order.length];
        await patchSettings({ chatWidthMode: next });
        break;
      }
    }
  });
  document.documentElement.appendChild(div);
}

function updateMiniPanelState() {
  const panel = document.getElementById(MINI_PANEL_ID);
  if (!panel || !currentSettings) return;
  panel.style.fontSize = '12px';
}

function enhanceCodeBlocks() {
  const s = currentSettings;
  if (!s || !s.enableCodeBlockTools) return;
  // Placeholder: add toolbars to pre > code blocks if not already
  const blocks = document.querySelectorAll('pre');
  blocks.forEach(pre => {
    if ((pre as any)._uiEnhanced) return;
    (pre as any)._uiEnhanced = true;
    const wrap = pre;
    wrap.style.position = 'relative';
    const tools = document.createElement('div');
    tools.className = 'copilot-ui-code-tools';
    const copyBtn = document.createElement('button');
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      const code = pre.textContent || '';
      navigator.clipboard.writeText(code).catch(() => {});
      copyBtn.textContent = '✓';
      setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
    });
    tools.appendChild(copyBtn);

    if (s.codeBlockAutoExpand) {
      // Ensure block not artificially collapsed (site-specific logic may be added)
      pre.style.maxHeight = 'none';
    }

    wrap.appendChild(tools);
  });
}

/**
 * Prompt counters: attempts to locate the input textarea and attach counters.
 */
function setupPromptCounters() {
  // Workers run periodically until found
  const interval = setInterval(() => {
    if (!currentSettings?.enablePromptCounters) return;
    if (document.getElementById(PROMPT_COUNTERS_ID)) return;
    const input = findPromptInput();
    if (!input) return;
    const container = document.createElement('div');
    container.id = PROMPT_COUNTERS_ID;
    container.textContent = '…';
    input.parentElement?.appendChild(container);
    wirePromptCounters(input, container);
  }, 1500);

  setTimeout(() => clearInterval(interval), 20000); // stop trying after 20s
}

function findPromptInput(): HTMLTextAreaElement | HTMLInputElement | null {
  // Heuristic: look for textarea with role or placeholder typical for chat
  const ta = document.querySelector('textarea');
  if (ta) return ta as HTMLTextAreaElement;
  const inp = document.querySelector('input[type="text"]');
  return (inp as HTMLInputElement) || null;
}

function wirePromptCounters(el: HTMLTextAreaElement | HTMLInputElement, container: HTMLElement) {
  const update = () => {
    if (!currentSettings?.enablePromptCounters) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    const text = el.value;
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    let tokenEst = '';
    if (currentSettings && currentSettings.showTokenEstimate) {
      const rough = Math.round(chars / 4); // heuristic
      tokenEst = ` | est ${rough} tokens`;
    }
    container.innerHTML = `<strong>${chars}</strong> chars | <strong>${words}</strong> words${tokenEst}`;
  };
  el.addEventListener('input', update);
  update();
}

/**
 * Runtime message listener for popup/options interactions.
 */
// Message handling (popup/options/background)
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isMessage(message)) return;
  log('runtime message', message.type);
  switch (message.type) {
    case 'getSettings':
    case 'requestSettingsSnapshot':
      sendResponse({ settings: currentSettings || null });
      break;
    case 'applyPartialSettings':
      if (message.patch && typeof message.patch === 'object') {
        patchSettings(message.patch as any).then(updated => {
          sendResponse({ settings: updated });
        });
        return true; // keep channel open for async response
      }
      sendResponse({ settings: currentSettings || null });
      break;
    case 'commandAction':
      if (message.action) {
        handleCommandAction(message.action);
      }
      sendResponse({ ok: true });
      break;
    default:
      break;
  }
  return true;
});

// Kick off
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => init().catch(() => {}));
} else {
  init().catch(() => {});
}

/**
 * Apply command actions (keyboard shortcuts).
 */
async function handleCommandAction(action: string) {
  const s = currentSettings;
  if (!s) return;
  switch (action) {
    case 'increaseFont':
      if (s.baseFontSizePx < 48)
        await patchSettings({ baseFontSizePx: s.baseFontSizePx + 1 });
      break;
    case 'decreaseFont':
      if (s.baseFontSizePx > 8)
        await patchSettings({ baseFontSizePx: s.baseFontSizePx - 1 });
      break;
    case 'resetFont':
      await patchSettings({ baseFontSizePx: 16 });
      break;
    case 'cycleWidth': {
      const order: Settings['chatWidthMode'][] = ['normal', 'wide', 'full', 'custom'];
      const idx = order.indexOf(s.chatWidthMode);
      const next = order[(idx + 1) % order.length];
      await patchSettings({ chatWidthMode: next });
      break;
    }
    case 'toggleCompact':
      await patchSettings({ enableCompactMode: !s.enableCompactMode });
      break;
    case 'toggleDistractions':
      await patchSettings({ enableDistractionHiding: !s.enableDistractionHiding });
      break;
  }
}
