/* ============================================================================
   Mess2Mail - Content Script Orchestrator
   Manages lifecycle, tab title & favicon spoofing, Alt+G toggle, SPA routing
   for facebook.com/messages, and live Messenger <-> Gmail synchronization.
   ============================================================================ */

(() => {
  const DEFAULT_SETTINGS = globalThis.MGM_DEFAULT_SETTINGS;

  let settings = { ...DEFAULT_SETTINGS };
  let stopBridgeObserver = null;
  let headObserver = null;
  let pendingSyncTimers = [];
  let lastToggleAt = 0;
  let originalTitle = document.title || "Messenger";
  let originalFaviconHref = "";
  let isActiveOnPage = false;

  function isMessengerUrl() {
    const host = window.location.hostname;
    const path = window.location.pathname;
    if (host.includes("messenger.com")) return true;
    if (host.includes("facebook.com") && path.startsWith("/messages")) return true;
    return false;
  }

  function isLoginScreen() {
    // Do not block the Messenger login form if the user is signed out
    const pwdInput = document.querySelector('input[type="password"]');
    if (!pwdInput || pwdInput.closest("#mgm-root")) return false;
    const hasConversations = Boolean(document.querySelector('a[href*="/t/"]'));
    return !hasConversations;
  }

  function getGmailTitle(unreadCount) {
    const inboxWord = settings.lang === "en" ? "Inbox" : "Hộp thư đến";
    const countStr = unreadCount > 0 ? ` (${unreadCount})` : "";
    return `${inboxWord}${countStr} - ${settings.myEmail} - Gmail`;
  }

  function applyTabDisguise(unreadCount) {
    if (!isActiveOnPage) return;
    const desiredTitle = getGmailTitle(unreadCount);
    if (document.title !== desiredTitle) {
      document.title = desiredTitle;
    }

    const desiredHref = window.MGM_ICONS.faviconDataUrl;
    const icons = Array.from(
      document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]')
    );

    if (icons.length === 0) {
      const link = document.createElement("link");
      link.rel = "shortcut icon";
      link.type = "image/x-icon";
      link.href = desiredHref;
      link.dataset.mgmIcon = "1";
      (document.head || document.documentElement).appendChild(link);
    } else {
      for (const link of icons) {
        if (!originalFaviconHref && link.href && !link.dataset.mgmIcon) {
          originalFaviconHref = link.href;
        }
        if (link.href !== desiredHref) {
          link.type = "image/x-icon";
          link.href = desiredHref;
        }
      }
    }
  }

  function restoreTabDisguise() {
    if (originalTitle) document.title = originalTitle;
    if (originalFaviconHref) {
      document.querySelectorAll('link[rel~="icon"]').forEach((l) => {
        l.href = originalFaviconHref;
      });
    } else {
      document.querySelectorAll('link[data-mgm-icon="1"]').forEach((l) => l.remove());
    }
  }

  function startHeadProtection() {
    if (headObserver) return;
    let headRaf = false;
    headObserver = new MutationObserver((mutations) => {
      if (!isActiveOnPage || headRaf) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const t = m.target;
        const tag = t && t.nodeType === Node.ELEMENT_NODE ? t.tagName : (t && t.parentElement ? t.parentElement.tagName : "");
        if (tag === "TITLE" || tag === "LINK") {
          relevant = true;
          break;
        }
        if (m.addedNodes && m.addedNodes.length > 0) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const n = m.addedNodes[j];
            if (n.tagName === "TITLE" || n.tagName === "LINK") {
              relevant = true;
              break;
            }
          }
          if (relevant) break;
        }
      }
      if (!relevant) return;
      headRaf = true;
      queueMicrotask(() => {
        headRaf = false;
        if (isActiveOnPage) {
          applyTabDisguise(window.MGM_RENDERER.getUnreadCount());
        }
      });
    });
    if (document.head) {
      headObserver.observe(document.head, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["href", "rel"]
      });
    }
  }

  function stopHeadProtection() {
    if (headObserver) {
      headObserver.disconnect();
      headObserver = null;
    }
  }

  function clearPendingSyncTimers() {
    for (let i = 0; i < pendingSyncTimers.length; i++) {
      clearTimeout(pendingSyncTimers[i]);
    }
    pendingSyncTimers = [];
  }

  function scheduleSyncBurst(delays) {
    clearPendingSyncTimers();
    for (let i = 0; i < delays.length; i++) {
      const id = setTimeout(() => {
        pendingSyncTimers = pendingSyncTimers.filter((t) => t !== id);
        syncNow();
      }, delays[i]);
      pendingSyncTimers.push(id);
    }
  }

  function syncNow() {
    if (!isActiveOnPage) return;
    try {
      const main = window.MGM_BRIDGE.findMainElement();
      const conversations = window.MGM_BRIDGE.getConversations(main);
      const inThreadView = window.MGM_RENDERER.getCurrentView() === "thread";
      const thread = inThreadView
        ? window.MGM_BRIDGE.getActiveThread(conversations, main)
        : null;
      const scrollState = inThreadView
        ? null
        : window.MGM_BRIDGE.getConversationsScrollState();
      window.MGM_RENDERER.updateData(conversations, thread, scrollState);
      applyTabDisguise(window.MGM_RENDERER.getUnreadCount());
    } catch (err) {
      console.warn("[Mess2Mail] syncNow error:", err);
    }
  }

  function activate() {
    if (!isMessengerUrl() || isLoginScreen()) {
      deactivate();
      return;
    }
    if (isActiveOnPage) return;
    isActiveOnPage = true;

    document.documentElement.classList.remove("mgm-disabled");
    document.documentElement.classList.add("mgm-active", "mgm-ready");

    window.MGM_RENDERER.mount(settings, {
      onOpenConversation: (id) => {
        window.MGM_BRIDGE.openConversation(id);
        scheduleSyncBurst([80, 300, 900, 1800, 3200]);
      },
      onSendMessage: async (text) => {
        const ok = await window.MGM_BRIDGE.sendMessage(text);
        scheduleSyncBurst([250, 700]);
        return ok;
      },
      onUploadFiles: async (files, captionText = "") => {
        const ok = await window.MGM_BRIDGE.uploadFiles(files, captionText);
        scheduleSyncBurst([600, 1400, 2600]);
        return ok;
      },
      onLoadOlder: () => {
        window.MGM_BRIDGE.loadOlderMessages();
        scheduleSyncBurst([600, 1400]);
      },
      onLoadOlderConversations: (direction = "older") => {
        window.MGM_BRIDGE.scrollConversations(direction);
        scheduleSyncBurst([160, 480, 1000]);
      },
      onUpdateSettings: (partial) => {
        settings = { ...settings, ...partial };
        saveSettings(settings);
        applyTabDisguise(window.MGM_RENDERER.getUnreadCount());
      },
      onToggleExtension: () => {
        toggleEnabled();
      },
      onRefresh: () => {
        syncNow();
      }
    });

    startHeadProtection();
    syncNow();
    stopBridgeObserver = window.MGM_BRIDGE.startObserving(syncNow);
  }

  function deactivate() {
    isActiveOnPage = false;
    clearPendingSyncTimers();
    document.documentElement.classList.remove("mgm-active");
    document.documentElement.classList.add("mgm-disabled", "mgm-ready");

    if (stopBridgeObserver) {
      stopBridgeObserver();
      stopBridgeObserver = null;
    }
    stopHeadProtection();
    if (isLoginScreen()) {
      window.MGM_BRIDGE.clearConversationCache();
    }
    window.MGM_RENDERER.unmount();
    restoreTabDisguise();
  }

  function toggleEnabled() {
    const now = Date.now();
    if (now - lastToggleAt < 250) return;
    lastToggleAt = now;
    settings.enabled = !settings.enabled;
    saveSettings(settings);
    if (settings.enabled && isMessengerUrl()) activate();
    else deactivate();
  }

  function loadSettings(cb) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          cb({ ...DEFAULT_SETTINGS });
          return;
        }
        cb({ ...DEFAULT_SETTINGS, ...items });
      });
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("mgm_settings") || "{}");
        cb({ ...DEFAULT_SETTINGS, ...saved });
      } catch {
        cb({ ...DEFAULT_SETTINGS });
      }
    }
  }

  function saveSettings(newSettings) {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set(newSettings);
    } else {
      try {
        localStorage.setItem("mgm_settings", JSON.stringify(newSettings));
      } catch {
        // ignore
      }
    }
  }

  // Hotkey: Alt+G instant toggle + Escape closes lightbox
  window.addEventListener("keydown", (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "g") {
      e.preventDefault();
      toggleEnabled();
    } else if (e.key === "Escape") {
      const lb = document.getElementById("mgm-lightbox-host");
      if (lb && lb.innerHTML) {
        lb.innerHTML = "";
        return;
      }
      const emojiBar = document.getElementById("mgm-emoji-bar");
      if (emojiBar && emojiBar.style.display !== "none") {
        emojiBar.style.display = "none";
        return;
      }
      const closeDrawer = document.getElementById("mgm-close-drawer");
      if (closeDrawer) closeDrawer.click();
    }
  });

  // Listen for popup / background command messages
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || !msg.type) return;
      if (msg.type === "MGM_TOGGLE") {
        toggleEnabled();
        sendResponse({ enabled: settings.enabled });
      } else if (msg.type === "MGM_SETTINGS_UPDATED" && msg.settings) {
        const prevEnabled = settings.enabled;
        settings = { ...settings, ...msg.settings };
        if (settings.enabled !== prevEnabled) {
          lastToggleAt = Date.now();
        }
        if (settings.enabled && isMessengerUrl()) {
          if (!isActiveOnPage) activate();
          else {
            window.MGM_RENDERER.applySettings(settings);
            applyTabDisguise(window.MGM_RENDERER.getUnreadCount());
          }
        } else {
          deactivate();
        }
        sendResponse({ ok: true });
      }
    });
  }

  // Watch SPA navigation & login transitions
  let lastPath = window.location.pathname;
  setInterval(() => {
    if (document.hidden) return;
    const pathChanged = window.location.pathname !== lastPath;
    if (pathChanged) lastPath = window.location.pathname;

    if (settings.enabled && isMessengerUrl() && !isLoginScreen()) {
      if (!isActiveOnPage) activate();
      else if (pathChanged) setTimeout(syncNow, 300);
    } else if (isActiveOnPage) {
      deactivate();
    }
  }, 1000);

  // Initialize
  loadSettings((loaded) => {
    settings = loaded;
    if (settings.enabled && isMessengerUrl()) {
      activate();
    } else {
      deactivate();
    }
  });
})();
