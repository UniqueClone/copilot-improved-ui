/// <reference types="chrome" />
/**
 * MV3 service worker.
 * - Handles keyboard commands and forwards them to active Copilot tab.
 * - Provides settings message handling so popup/options work even when no content script is injected yet.
 */

import { CommandActionMessage, isMessage } from '../shared/messaging.js';
import { loadSettings, patchSettings } from '../shared/storage.js';

function mapCommandToAction(command: string): CommandActionMessage['action'] | null {
  switch (command) {
    case 'increase_font': return 'increaseFont';
    case 'decrease_font': return 'decreaseFont';
    case 'reset_font': return 'resetFont';
    case 'cycle_width': return 'cycleWidth';
    // (Removed extra commands to satisfy Edge shortcut limit)
    default: return null;
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  const action = mapCommandToAction(command);
  if (!action) return;

  const tabs = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
    url: ['https://copilot.microsoft.com/*', 'https://www.bing.com/chat*']
  });

  if (!tabs.length || tabs[0].id == null) return;

  chrome.tabs.sendMessage(tabs[0].id, <CommandActionMessage>{
    type: 'commandAction',
    action
  }, () => {
    // Swallow missing receiver errors if content script not injected
    void chrome.runtime.lastError;
  });
});

/**
 * Settings bridge:
 * Allows popup/options pages to read & patch settings when there is
 * no content script present in the currently focused tab (avoids
 * "Receiving end does not exist" runtime.lastError).
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isMessage(message)) return;

  (async () => {
    switch (message.type) {
      case 'getSettings':
      case 'requestSettingsSnapshot': {
        const s = await loadSettings();
        sendResponse({ settings: s });
        break;
      }
      case 'applyPartialSettings': {
        if (message.patch && typeof message.patch === 'object') {
          const updated = await patchSettings(message.patch as any);

          // Broadcast to all relevant tabs so active sessions update
          const tabs = await chrome.tabs.query({
            url: ['https://copilot.microsoft.com/*', 'https://www.bing.com/chat*']
          });
          for (const t of tabs) {
            if (t.id != null) {
              chrome.tabs.sendMessage(t.id, {
                type: 'settingsUpdated',
                settings: updated
              }, () => {
                // Ignore error when tab has no content script yet
                void chrome.runtime.lastError;
              });
            }
          }
          sendResponse({ settings: updated });
        } else {
          const s = await loadSettings();
          sendResponse({ settings: s });
        }
        break;
      }
      default:
        // ignore
        break;
    }
  })();

  return true; // keep channel open for async response
});

// Placeholder for future migrations / install events
chrome.runtime.onInstalled.addListener((_details) => {
  // Could run migrations here.
});
