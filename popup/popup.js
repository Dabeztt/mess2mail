/* Mess2Mail - Popup Settings Controller */

const DEFAULT_SETTINGS = globalThis.MGM_DEFAULT_SETTINGS;

const els = {
  enabled: document.getElementById("opt-enabled"),
  theme: document.getElementById("opt-theme"),
  lang: document.getElementById("opt-lang"),
  email: document.getElementById("opt-email"),
  avatar: document.getElementById("opt-avatar"),
  media: document.getElementById("opt-media"),
  subjects: document.getElementById("opt-subjects"),
  enter: document.getElementById("opt-enter"),
  statusPill: document.getElementById("status-pill")
};

function renderStatus(enabled) {
  els.statusPill.classList.toggle("off", !enabled);
  els.statusPill.textContent = enabled
    ? "Đang bật chế độ Gmail (Alt+G để đổi nhanh)"
    : "Đang tắt - hiển thị Messenger gốc";
}

function readFromUI() {
  return {
    enabled: els.enabled.checked,
    theme: els.theme.value,
    lang: els.lang.value,
    myEmail: els.email.value.trim() || DEFAULT_SETTINGS.myEmail,
    stealthAvatar: els.avatar.checked,
    stealthMedia: els.media.checked,
    workSubjects: els.subjects.checked,
    enterToSend: els.enter.checked
  };
}

function broadcastSettings(settings) {
  chrome.storage.sync.set(settings, () => {
    chrome.tabs.query(
      {
        url: [
          "https://www.messenger.com/*",
          "https://messenger.com/*",
          "https://www.facebook.com/messages*",
          "https://web.facebook.com/messages*"
        ]
      },
      (tabs) => {
        if (chrome.runtime.lastError || !tabs) return;
        for (const tab of tabs) {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, {
              type: "MGM_SETTINGS_UPDATED",
              settings
            }).catch(() => {});
          }
        }
      }
    );
  });
}

chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
  const s = chrome.runtime.lastError
    ? { ...DEFAULT_SETTINGS }
    : { ...DEFAULT_SETTINGS, ...items };
  els.enabled.checked = s.enabled;
  els.theme.value = s.theme || "light";
  els.lang.value = s.lang;
  els.email.value = s.myEmail;
  els.avatar.checked = s.stealthAvatar;
  els.media.checked = s.stealthMedia;
  els.subjects.checked = s.workSubjects;
  els.enter.checked = s.enterToSend;
  renderStatus(s.enabled);
});

let emailDebounce = null;
Object.values(els).forEach((el) => {
  if (!el || el === els.statusPill) return;
  const apply = () => {
    const next = readFromUI();
    renderStatus(next.enabled);
    broadcastSettings(next);
  };
  el.addEventListener("change", apply);
  if (el === els.email) {
    el.addEventListener("input", () => {
      if (emailDebounce) clearTimeout(emailDebounce);
      emailDebounce = setTimeout(() => {
        emailDebounce = null;
        apply();
      }, 250);
    });
  }
});
