/* Mess2Mail - MV3 Background Service Worker */
importScripts("/src/defaults.js");

const DEFAULT_SETTINGS = globalThis.MGM_DEFAULT_SETTINGS;

const MESSENGER_TAB_PATTERNS = [
  "https://www.messenger.com/*",
  "https://messenger.com/*",
  "https://www.facebook.com/messages*",
  "https://web.facebook.com/messages*"
];

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    if (chrome.runtime.lastError) return;
    chrome.storage.sync.set({ ...DEFAULT_SETTINGS, ...items });
  });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "toggle-gmail-mode") return;

  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    if (chrome.runtime.lastError) return;
    const updated = { ...DEFAULT_SETTINGS, ...items, enabled: !items.enabled };
    chrome.storage.sync.set(updated, () => {
      chrome.tabs.query({ url: MESSENGER_TAB_PATTERNS }, (tabs) => {
        if (chrome.runtime.lastError || !tabs) return;
        for (const tab of tabs) {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, {
              type: "MGM_SETTINGS_UPDATED",
              settings: updated
            }).catch(() => {});
          }
        }
      });
    });
  });
});
