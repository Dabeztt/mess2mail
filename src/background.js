/* Mess2Mail — MV3 Background Service Worker */
importScripts("/src/defaults.js");

const DEFAULT_SETTINGS = globalThis.MGM_DEFAULT_SETTINGS;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    chrome.storage.sync.set({ ...DEFAULT_SETTINGS, ...items });
  });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "toggle-gmail-mode") return;

  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    const updated = { ...DEFAULT_SETTINGS, ...items, enabled: !items.enabled };
    chrome.storage.sync.set(updated, () => {
      chrome.tabs.query(
        { url: ["https://www.messenger.com/*", "https://www.facebook.com/messages*"] },
        (tabs) => {
          for (const tab of tabs) {
            if (tab.id) {
              chrome.tabs.sendMessage(tab.id, {
                type: "MGM_SETTINGS_UPDATED",
                settings: updated
              }).catch(() => {});
            }
          }
        }
      );
    });
  });
});
