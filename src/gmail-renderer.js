/* ============================================================================
   Mess2Mail - Pixel-Perfect Gmail 2026 Material 3 Renderer (Lean Core Logic)
   Keeps 100% authentic Gmail layout & visual chrome; runs clean logic for real
   Messenger chat (Inbox, Search, Starred, Sent, Thread, Reply, Media, Settings).
   ============================================================================ */

window.MGM_RENDERER = (() => {
  const ICONS = window.MGM_ICONS;
  const I18N = window.MGM_I18N;
  const ROOT_ID = "mgm-root";

  const state = {
    view: "inbox", // "inbox" | "thread"
    folder: "inbox", // "inbox" | "starred" | "snoozed" | "sent" | "drafts" | "purchases"
    tab: "primary", // "primary" | "promotions" | "social" | "updates"
    sidebarCollapsed: false,
    settingsOpen: false,
    searchQuery: "",
    activeThreadId: null,
    conversations: [],
    thread: { id: null, name: "", avatar: "", messages: [], status: "loading" },
    selectedIds: new Set(),
    starredIds: new Set(loadJsonArray("mgm_starred")),
    collapsedCardKeys: new Set(),
    pendingFiles: [],
    replyOpen: true,
    settings: { ...globalThis.MGM_DEFAULT_SETTINGS },
    lastInboxSig: "",
    lastThreadSig: "",
    toastTimer: null,
    searchDebounceTimer: null,
    threadLoadingSince: 0,
    threadRetried: false,
    hasRenderedMessagesForThread: false,
    lastRenderedMsgCount: 0,
    lastRenderedLastMsgId: "",
    inboxCanNewer: false,
    inboxCanOlder: true,
    inboxRenderLimit: 20,
    inboxLoadingMore: false,
    inboxLoadMoreTimer: null,
    threadRetryTimer: null,
    threadTimeoutTimer: null
  };

  let callbacks = {
    onOpenConversation: () => {},
    onSendMessage: async () => false,
    onUploadFiles: async () => false,
    onLoadOlder: () => {},
    onLoadOlderConversations: () => {},
    onUpdateSettings: () => {},
    onToggleExtension: () => {},
    onRefresh: () => {}
  };

  let rootEl = null;

  function loadJsonArray(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  function saveSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch {
      // ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    const s = String(url || "").trim();
    if (/^(?:https?:|blob:|data:image\/)/i.test(s)) return s;
    return "";
  }

  function linkifyText(str) {
    const escaped = escapeHtml(str);
    return escaped.replace(/https?:\/\/[^\s<>"']+/gi, (raw) => {
      // Strip common trailing punctuation outside URL
      let url = raw;
      let trailing = "";
      while (/[.,;:!?)}\]]$/.test(url)) {
        trailing = url.slice(-1) + trailing;
        url = url.slice(0, -1);
      }
      if (!url) return raw;
      return `<a class="mgm-msg-link" href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>${trailing}`;
    });
  }

  function t(key) {
    return I18N.t(state.settings.lang, key);
  }

  function showToast(msg) {
    if (!rootEl) return;
    const toast = rootEl.querySelector("#mgm-toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2400);
  }

  function getFilteredConversations() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.conversations.filter((conv) => {
      if (state.folder === "starred" && !state.starredIds.has(conv.id)) return false;
      if (state.folder === "snoozed" || state.folder === "drafts" || state.folder === "purchases") {
        return false;
      }
      if (state.folder === "sent") {
        const s = (conv.snippet || "").toLowerCase();
        if (!s.startsWith("you:") && !s.startsWith("bạn:")) return false;
      }

      if (state.folder === "inbox") {
        if (state.tab === "promotions") return false;
        if (state.tab === "social") {
          const isGroup =
            conv.name.includes(",") ||
            conv.name.toLowerCase().includes("nhóm") ||
            conv.name.toLowerCase().includes("group");
          if (!isGroup) return false;
        } else if (state.tab === "updates") {
          if (!conv.unread) return false;
        }
      }

      if (q) {
        const subject = I18N.getSubjectForConversation(
          conv,
          state.settings.lang,
          state.settings.workSubjects
        ).toLowerCase();
        return (
          conv.name.toLowerCase().includes(q) ||
          (conv.snippet || "").toLowerCase().includes(q) ||
          subject.includes(q)
        );
      }
      return true;
    });
  }

  function getUnreadCount() {
    return state.conversations.filter((c) => c.unread).length;
  }

  function groupMessagesToEmailCards(messages) {
    const cards = [];
    for (const msg of messages) {
      const last = cards[cards.length - 1];
      if (
        last &&
        last.isMine === msg.isMine &&
        last.senderName === msg.senderName &&
        last.timeLabel === msg.timeLabel &&
        last.items.length < 8
      ) {
        last.items.push(msg);
      } else {
        cards.push({
          key: `${msg.id}_${cards.length}`,
          isMine: msg.isMine,
          senderName: msg.senderName,
          senderAvatar: msg.senderAvatar,
          timeLabel: msg.timeLabel,
          items: [msg]
        });
      }
    }
    return cards;
  }

  function mount(initialSettings, cbs) {
    if (initialSettings) {
      state.settings = { ...state.settings, ...initialSettings };
    }
    if (cbs) {
      callbacks = { ...callbacks, ...cbs };
    }

    if (document.getElementById(ROOT_ID)) {
      rootEl = document.getElementById(ROOT_ID);
      return;
    }

    rootEl = document.createElement("div");
    rootEl.id = ROOT_ID;
    document.body.appendChild(rootEl);

    renderShell();
    bindShellEvents();
  }

  function clearThreadWatchTimers() {
    if (state.threadRetryTimer) {
      clearTimeout(state.threadRetryTimer);
      state.threadRetryTimer = null;
    }
    if (state.threadTimeoutTimer) {
      clearTimeout(state.threadTimeoutTimer);
      state.threadTimeoutTimer = null;
    }
  }

  function formatFileSize(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function clearPendingFiles() {
    for (const item of state.pendingFiles) {
      if (item.previewUrl) {
        try {
          URL.revokeObjectURL(item.previewUrl);
        } catch {
          // ignore
        }
      }
    }
    state.pendingFiles = [];
  }

  function normalizeClipboardFile(file, idx) {
    if (!file) return null;
    const rawName = (file.name || "").trim();
    const isImage = (file.type || "").startsWith("image/");
    if (rawName && rawName.toLowerCase() !== "image.png") return file;
    const ext = isImage ? (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "") || "png" : "bin";
    const stamp = String(Date.now()).slice(-5);
    const cleanName = isImage ? `IMG_${stamp}_${idx + 1}.${ext}` : rawName || `file_${stamp}_${idx + 1}`;
    try {
      return new File([file], cleanName, { type: file.type || "application/octet-stream" });
    } catch {
      return file;
    }
  }

  function addPendingFiles(fileList) {
    const incoming = Array.from(fileList || []).filter(Boolean);
    if (incoming.length === 0) return 0;

    let added = 0;
    for (let i = 0; i < incoming.length; i++) {
      if (state.pendingFiles.length >= 10) break;
      const file = normalizeClipboardFile(incoming[i], state.pendingFiles.length + i);
      if (!file) continue;
      const isImage = (file.type || "").startsWith("image/");
      let previewUrl = "";
      if (isImage) {
        try {
          previewUrl = URL.createObjectURL(file);
        } catch {
          previewUrl = "";
        }
      }
      state.pendingFiles.push({
        id: `pf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name || "attachment",
        size: file.size || 0,
        isImage,
        previewUrl
      });
      added++;
    }

    if (added > 0) {
      renderPendingAttachments();
      const ta = rootEl && rootEl.querySelector("#mgm-reply-textarea");
      if (ta) ta.focus();
    }
    return added;
  }

  function removePendingFile(pendingId) {
    const idx = state.pendingFiles.findIndex((f) => f.id === pendingId);
    if (idx < 0) return;
    const [removed] = state.pendingFiles.splice(idx, 1);
    if (removed && removed.previewUrl) {
      try {
        URL.revokeObjectURL(removed.previewUrl);
      } catch {
        // ignore
      }
    }
    renderPendingAttachments();
  }

  function renderPendingAttachments() {
    if (!rootEl) return;
    const host = rootEl.querySelector("#mgm-pending-attachments");
    if (!host) return;

    if (state.pendingFiles.length === 0) {
      host.style.display = "none";
      host.innerHTML = "";
      return;
    }

    host.style.display = "flex";
    host.innerHTML = state.pendingFiles
      .map((item) => {
        const showThumb = item.isImage && item.previewUrl && !state.settings.stealthMedia;
        const previewAttr = item.isImage && item.previewUrl
          ? `data-pending-preview="${escapeHtml(item.previewUrl)}"`
          : "";
        return `
          <div class="mgm-pending-chip" data-pending-id="${escapeHtml(item.id)}">
            ${
              showThumb
                ? `<img class="mgm-pending-thumb" src="${escapeHtml(item.previewUrl)}" alt="" ${previewAttr} />`
                : `<span class="mgm-pending-badge ${item.isImage ? "img" : "doc"}" ${previewAttr}>${item.isImage ? "IMG" : "FILE"}</span>`
            }
            <span class="mgm-pending-meta" ${previewAttr}>
              <span class="mgm-pending-name">${escapeHtml(item.name)}</span>
              <span class="mgm-pending-size">${escapeHtml(formatFileSize(item.size))}</span>
            </span>
            <button type="button" class="mgm-pending-remove" data-remove-pending="${escapeHtml(item.id)}" title="${escapeHtml(t("removeAttachment"))}">&times;</button>
          </div>
        `;
      })
      .join("");
  }

  function unmount() {
    clearThreadWatchTimers();
    clearPendingFiles();
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    if (state.searchDebounceTimer) {
      clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = null;
    }
    if (state.inboxLoadMoreTimer) {
      clearTimeout(state.inboxLoadMoreTimer);
      state.inboxLoadMoreTimer = null;
    }
    if (rootEl && rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
    rootEl = null;
    state.threadLoadingSince = 0;
    state.hasRenderedMessagesForThread = false;
    state.lastInboxSig = "";
    state.lastThreadSig = "";
  }

  function renderShell() {
    if (!rootEl) return;
    const myInitial = (state.settings.myEmail || "U")[0].toUpperCase();

    rootEl.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    rootEl.classList.toggle("mgm-dark", state.settings.theme === "dark");

    rootEl.innerHTML = `
      <div class="mgm-shell-right">
        <!-- TOP HEADER (exact live mail.google.com layout & order) -->
        <header class="mgm-header">
          <div class="mgm-header-left">
            <button class="mgm-hamburger-btn" id="mgm-menu-btn" title="Main menu">${ICONS.menu}</button>
            <div class="mgm-brand" id="mgm-brand-btn" title="Gmail">
              ${state.settings.theme === "dark" ? ICONS.gmailLockupDark : ICONS.gmailLockupLight}
            </div>
          </div>

          <div class="mgm-header-center">
            <div class="mgm-search-box">
              <button class="mgm-search-icon-btn" id="mgm-search-btn" title="Search">${ICONS.search}</button>
              <input
                type="text"
                class="mgm-search-input"
                id="mgm-search-input"
                placeholder="${escapeHtml(t("searchPlaceholder"))}"
                value="${escapeHtml(state.searchQuery)}"
                autocomplete="off"
              />
              <button class="mgm-icon-btn sm" id="mgm-search-clear" title="Clear" style="display:${state.searchQuery ? "inline-flex" : "none"}">${ICONS.close}</button>
              <button class="mgm-filter-icon-btn" title="Show search options">${ICONS.tune}</button>
            </div>
          </div>

          <div class="mgm-header-right">
            <button class="mgm-icon-btn mgm-hdr-gap-8" title="Support">${ICONS.help}</button>
            <button class="mgm-icon-btn mgm-hdr-gap-8" id="mgm-settings-btn" title="${escapeHtml(t("tooltipSettings"))}">${ICONS.settings}</button>
            <button class="mgm-gemini-btn mgm-hdr-gap-12" title="${escapeHtml(t("askGemini"))}">${ICONS.geminiSpark}</button>
            <button class="mgm-upgrade-btn mgm-hdr-gap-12" title="${escapeHtml(t("upgrade"))}">${escapeHtml(t("upgrade"))}</button>
            <button class="mgm-icon-btn mgm-hdr-gap-8" title="Google apps">${ICONS.apps}</button>
            <div class="mgm-user-avatar-wrap" id="mgm-user-avatar" title="${escapeHtml(state.settings.myEmail)}">
              <div class="mgm-user-avatar">${escapeHtml(myInitial)}</div>
            </div>
          </div>
        </header>

        <!-- MAIN BODY -->
        <div class="mgm-body">
          <!-- LEFT SIDEBAR -->
          <aside class="mgm-sidebar">
            <div class="mgm-compose-wrap">
              <button class="mgm-compose-btn" id="mgm-compose-btn">
                <span class="mgm-compose-icon-slot">${ICONS.compose}</span>
                <span class="mgm-compose-label">${escapeHtml(t("compose"))}</span>
              </button>
            </div>

            <nav class="mgm-nav-list" id="mgm-nav-list">
              <div class="mgm-nav-item ${state.folder === "inbox" ? "active" : ""}" data-folder="inbox">
                <span class="mgm-nav-icon" id="mgm-inbox-nav-icon">${state.folder === "inbox" ? ICONS.inboxActive : ICONS.inbox}</span>
                <span class="mgm-nav-label">${escapeHtml(t("inbox"))}</span>
                <span class="mgm-nav-count" id="mgm-inbox-count"></span>
              </div>
              <div class="mgm-nav-item ${state.folder === "starred" ? "active" : ""}" data-folder="starred">
                <span class="mgm-nav-icon">${ICONS.starOutline}</span>
                <span class="mgm-nav-label">${escapeHtml(t("starred"))}</span>
              </div>
              <div class="mgm-nav-item ${state.folder === "snoozed" ? "active" : ""}" data-folder="snoozed">
                <span class="mgm-nav-icon">${ICONS.snooze}</span>
                <span class="mgm-nav-label">${escapeHtml(t("snoozed"))}</span>
              </div>
              <div class="mgm-nav-item ${state.folder === "sent" ? "active" : ""}" data-folder="sent">
                <span class="mgm-nav-icon">${ICONS.sent}</span>
                <span class="mgm-nav-label">${escapeHtml(t("sent"))}</span>
              </div>
              <div class="mgm-nav-item ${state.folder === "drafts" ? "active" : ""}" data-folder="drafts">
                <span class="mgm-nav-icon">${ICONS.drafts}</span>
                <span class="mgm-nav-label">${escapeHtml(t("drafts"))}</span>
              </div>
              <div class="mgm-nav-item ${state.folder === "purchases" ? "active" : ""}" data-folder="purchases">
                <span class="mgm-nav-icon">${ICONS.purchases}</span>
                <span class="mgm-nav-label">${escapeHtml(t("purchases"))}</span>
              </div>
              <div class="mgm-nav-item">
                <span class="mgm-nav-icon">${ICONS.expandMore}</span>
                <span class="mgm-nav-label">${escapeHtml(t("more"))}</span>
              </div>
            </nav>

            <div class="mgm-labels-header">
              <span>${escapeHtml(t("labels"))}</span>
              <button class="mgm-icon-btn sm" title="Create new label">${ICONS.plus}</button>
            </div>
          </aside>

          <!-- MAIN WHITE CONTENT CARD -->
          <main class="mgm-main-card" id="mgm-main-card"></main>

          <!-- QUICK SETTINGS DRAWER -->
          <aside class="mgm-settings-drawer" id="mgm-settings-drawer" style="display:${state.settingsOpen ? "flex" : "none"}"></aside>

          <!-- RIGHT WORKSPACE COMPANION RAIL (exact 56px slot pitch) -->
          <aside class="mgm-right-rail">
            <div class="mgm-rail-slot"><button class="mgm-icon-btn" title="Calendar">${ICONS.gCalendar}</button></div>
            <div class="mgm-rail-slot"><button class="mgm-icon-btn" title="Keep">${ICONS.gKeep}</button></div>
            <div class="mgm-rail-slot"><button class="mgm-icon-btn" title="Tasks">${ICONS.gTasks}</button></div>
            <div class="mgm-rail-slot"><button class="mgm-icon-btn" title="Contacts">${ICONS.gContacts}</button></div>
            <div class="mgm-rail-divider"></div>
            <div class="mgm-rail-slot"><button class="mgm-icon-btn" title="Get Add-ons">${ICONS.railPlus}</button></div>
            <div class="mgm-rail-slot mgm-rail-bottom"><button class="mgm-icon-btn" title="Hide side panel">${ICONS.hideSidePanel}</button></div>
          </aside>
        </div>
      </div>

      <div id="mgm-lightbox-host"></div>
      <input type="file" id="mgm-file-picker" multiple style="display:none" />
      <div class="mgm-toast" id="mgm-toast"></div>
    `;

    renderMainCard(true);
    renderSettingsDrawer();
    updateSidebarBadges();
  }

  function bindShellEvents() {
    if (!rootEl) return;

    rootEl.querySelector("#mgm-menu-btn").addEventListener("click", () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      rootEl.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    });

    const searchInput = rootEl.querySelector("#mgm-search-input");
    const searchClear = rootEl.querySelector("#mgm-search-clear");

    rootEl.querySelector("#mgm-brand-btn").addEventListener("click", () => {
      state.view = "inbox";
      state.folder = "inbox";
      state.tab = "primary";
      state.searchQuery = "";
      state.inboxRenderLimit = 20;
      searchInput.value = "";
      searchClear.style.display = "none";
      callbacks.onLoadOlderConversations("top");
      updateActiveNav();
      renderMainCard(true);
    });

    rootEl.querySelector("#mgm-search-btn").addEventListener("click", () => {
      searchInput.focus();
    });

    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      searchClear.style.display = state.searchQuery ? "inline-flex" : "none";
      if (state.searchDebounceTimer) clearTimeout(state.searchDebounceTimer);
      state.searchDebounceTimer = setTimeout(() => {
        state.searchDebounceTimer = null;
        if (state.view !== "inbox") {
          state.view = "inbox";
          renderMainCard(true);
        } else {
          renderInboxRows(true);
        }
      }, 80);
    });

    searchClear.addEventListener("click", () => {
      if (state.searchDebounceTimer) {
        clearTimeout(state.searchDebounceTimer);
        state.searchDebounceTimer = null;
      }
      state.searchQuery = "";
      searchInput.value = "";
      searchClear.style.display = "none";
      renderInboxRows(true);
    });

    const toggleSettings = () => {
      state.settingsOpen = !state.settingsOpen;
      renderSettingsDrawer();
    };

    rootEl.querySelector("#mgm-settings-btn").addEventListener("click", toggleSettings);
    rootEl.querySelector("#mgm-user-avatar").addEventListener("click", toggleSettings);

    rootEl.querySelector("#mgm-compose-btn").addEventListener("click", () => {
      if (state.view === "thread") {
        const ta = rootEl.querySelector("#mgm-reply-textarea");
        if (ta) {
          ta.focus();
          ta.scrollIntoView({ behavior: "smooth", block: "nearest" });
          return;
        }
      }
      searchInput.focus();
    });

    rootEl.querySelectorAll(".mgm-nav-item[data-folder]").forEach((item) => {
      item.addEventListener("click", () => {
        state.folder = item.getAttribute("data-folder");
        state.view = "inbox";
        state.inboxRenderLimit = 20;
        if (state.folder === "inbox") {
          callbacks.onLoadOlderConversations("top");
        }
        updateActiveNav();
        renderMainCard(true);
      });
    });

    rootEl.querySelector("#mgm-file-picker").addEventListener("change", (e) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        const added = addPendingFiles(files);
        if (added > 0) showToast(t("pastedToast"));
        e.target.value = "";
      }
    });
  }

  function updateActiveNav() {
    if (!rootEl) return;
    rootEl.querySelectorAll(".mgm-nav-item[data-folder]").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-folder") === state.folder);
    });
    const inboxIcon = rootEl.querySelector("#mgm-inbox-nav-icon");
    if (inboxIcon) {
      inboxIcon.innerHTML = state.folder === "inbox" ? ICONS.inboxActive : ICONS.inbox;
    }
  }

  function updateSidebarBadges() {
    if (!rootEl) return;
    const unread = getUnreadCount();
    const inboxCount = rootEl.querySelector("#mgm-inbox-count");
    if (inboxCount) {
      const nextText = unread > 0 ? String(unread) : "";
      if (inboxCount.textContent !== nextText) {
        inboxCount.textContent = nextText;
      }
    }
  }

  function renderMainCard(force = false) {
    if (!rootEl) return;
    const mainCard = rootEl.querySelector("#mgm-main-card");
    if (!mainCard) return;

    if (state.view === "inbox") {
      renderInboxStructure(mainCard);
      renderInboxRows(force);
    } else {
      renderThreadStructure(mainCard);
      renderThreadMessages(force);
    }
  }

  /* ======================== INBOX VIEW ======================== */
  function renderInboxStructure(mainCard) {
    const filtered = getFilteredConversations();
    const total = filtered.length;
    const rangeText =
      total > 0
        ? state.settings.lang === "vi"
          ? `1–${total} trong số ${total}`
          : `1–${total} of ${total}`
        : "0";

    const unreadTotal = getUnreadCount();
    const firstUnread = state.conversations.find((c) => c.unread);
    const updatesSub = firstUnread ? `${firstUnread.name} - ${firstUnread.snippet}` : t("tabUpdatesSub");

    mainCard.innerHTML = `
      <div class="mgm-toolbar">
        <div class="mgm-toolbar-left">
          <div class="mgm-split-btn">
            <button class="mgm-icon-btn sm" id="mgm-select-all" title="Select">${ICONS.checkboxOutline}</button>
            <button class="mgm-caret-tiny" title="Select options">${ICONS.arrowDropDown}</button>
          </div>
          <button class="mgm-icon-btn sm" id="mgm-refresh-btn" title="${escapeHtml(t("tooltipRefresh"))}">${ICONS.refresh}</button>
          <button class="mgm-icon-btn sm" title="More">${ICONS.moreVert}</button>
        </div>
        <div class="mgm-toolbar-right">
          <span class="mgm-page-range" id="mgm-inbox-range">${escapeHtml(rangeText)}</span>
          <button class="mgm-icon-btn sm ${state.inboxCanNewer ? "" : "mgm-toolbar-disabled"}" id="mgm-inbox-newer" title="Newer">${ICONS.chevronLeft}</button>
          <button class="mgm-icon-btn sm ${state.inboxCanOlder ? "" : "mgm-toolbar-disabled"}" id="mgm-inbox-older" title="Older">${ICONS.chevronRight}</button>
          <div class="mgm-split-btn" style="margin-left:4px;">
            <button class="mgm-icon-btn sm" title="Input tools">${ICONS.keyboard}</button>
            <button class="mgm-caret-tiny" title="Input tools options">${ICONS.arrowDropDown}</button>
          </div>
        </div>
      </div>

      <div class="mgm-inbox-scroll">
        ${
          state.folder === "inbox"
            ? `<div class="mgm-tabs">
                <div class="mgm-tab ${state.tab === "primary" ? "active" : ""}" data-tab="primary">
                  ${state.tab === "primary" ? ICONS.tabPrimaryActive : ICONS.tabPrimary}
                  <div class="mgm-tab-text">
                    <div class="mgm-tab-title-row">
                      <span class="mgm-tab-title">${escapeHtml(t("tabPrimary"))}</span>
                    </div>
                  </div>
                </div>
                <div class="mgm-tab ${state.tab === "promotions" ? "active" : ""}" data-tab="promotions">
                  ${state.tab === "promotions" ? ICONS.tabPromotionsActive : ICONS.tabPromotions}
                  <div class="mgm-tab-text">
                    <div class="mgm-tab-title-row">
                      <span class="mgm-tab-title">${escapeHtml(t("tabPromotions"))}</span>
                    </div>
                  </div>
                </div>
                <div class="mgm-tab ${state.tab === "social" ? "active" : ""}" data-tab="social">
                  ${state.tab === "social" ? ICONS.tabSocialActive : ICONS.tabSocial}
                  <div class="mgm-tab-text">
                    <div class="mgm-tab-title-row">
                      <span class="mgm-tab-title">${escapeHtml(t("tabSocial"))}</span>
                    </div>
                  </div>
                </div>
                <div class="mgm-tab ${state.tab === "updates" ? "active" : ""}" data-tab="updates">
                  ${state.tab === "updates" ? ICONS.tabUpdatesActive : ICONS.tabUpdates}
                  <div class="mgm-tab-text">
                    <div class="mgm-tab-title-row">
                      <span class="mgm-tab-title">${escapeHtml(t("tabUpdates"))}</span>
                      <span class="mgm-tab-pill orange" id="mgm-updates-badge" style="display:${unreadTotal > 0 ? "inline-block" : "none"}">${unreadTotal} ${escapeHtml(t("badgeNew").toLowerCase())}</span>
                    </div>
                    <span class="mgm-tab-sub" id="mgm-updates-sub">${escapeHtml(updatesSub)}</span>
                  </div>
                </div>
              </div>`
            : ""
        }

        <div class="mgm-email-list" id="mgm-email-list"></div>
        <div class="mgm-inbox-load-more-wrap" id="mgm-inbox-load-more-wrap" style="display:none;">
          <button type="button" class="mgm-load-older-btn" id="mgm-inbox-load-more-btn">
            ${ICONS.refresh}
            <span id="mgm-inbox-load-more-label">${escapeHtml(t("loadMoreConversations"))}</span>
          </button>
        </div>

        <footer class="mgm-inbox-footer">
          <div>
            <div class="mgm-storage-bar"><div class="mgm-storage-fill"></div></div>
            <div>${escapeHtml(t("storageFooter"))}</div>
          </div>
          <div>${escapeHtml(t("termsFooter"))}</div>
          <div>${escapeHtml(t("lastActivity"))}</div>
        </footer>
      </div>
    `;

    mainCard.querySelector("#mgm-select-all").addEventListener("click", () => {
      const visible = getFilteredConversations().slice(0, state.inboxRenderLimit);
      const allSelected = visible.length > 0 && visible.every((c) => state.selectedIds.has(c.id));
      if (allSelected) state.selectedIds.clear();
      else visible.forEach((c) => state.selectedIds.add(c.id));
      renderInboxRows(true);
    });

    mainCard.querySelector("#mgm-refresh-btn").addEventListener("click", () => {
      callbacks.onLoadOlderConversations("top");
      callbacks.onRefresh();
      showToast(t("syncToast"));
    });

    const newerConvBtn = mainCard.querySelector("#mgm-inbox-newer");
    if (newerConvBtn) {
      newerConvBtn.addEventListener("click", () => {
        const scroller = mainCard.querySelector(".mgm-inbox-scroll");
        if (scroller && scroller.scrollTop > 0) {
          scroller.scrollTop = 0;
        }
        if (state.inboxCanNewer) {
          callbacks.onLoadOlderConversations("top");
        }
      });
    }

    const triggerLoadMoreInbox = () => {
      const filteredNow = getFilteredConversations();
      const prevLimit = state.inboxRenderLimit;
      if (state.inboxRenderLimit < 300) {
        state.inboxRenderLimit = Math.min(300, state.inboxRenderLimit + 20);
      }
      const needMoreFromMessenger =
        state.inboxRenderLimit >= filteredNow.length && state.inboxCanOlder;
      if (needMoreFromMessenger) {
        state.inboxLoadingMore = true;
        if (state.inboxLoadMoreTimer) clearTimeout(state.inboxLoadMoreTimer);
        state.inboxLoadMoreTimer = setTimeout(() => {
          state.inboxLoadMoreTimer = null;
          state.inboxLoadingMore = false;
          renderInboxRows(true);
        }, 1600);
        callbacks.onLoadOlderConversations("older");
      }
      if (state.inboxRenderLimit !== prevLimit || needMoreFromMessenger) {
        renderInboxRows(true);
      }
    };

    const olderConvBtn = mainCard.querySelector("#mgm-inbox-older");
    if (olderConvBtn) {
      olderConvBtn.addEventListener("click", () => {
        triggerLoadMoreInbox();
        const scroller = mainCard.querySelector(".mgm-inbox-scroll");
        if (scroller) {
          scroller.scrollTop = Math.min(
            scroller.scrollHeight,
            scroller.scrollTop + Math.max(320, Math.round(scroller.clientHeight * 0.7))
          );
        }
      });
    }

    const loadMoreBtn = mainCard.querySelector("#mgm-inbox-load-more-btn");
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", () => {
        triggerLoadMoreInbox();
      });
    }

    const inboxScroll = mainCard.querySelector(".mgm-inbox-scroll");
    if (inboxScroll) {
      let lastOlderAt = 0;
      let lastTopSyncAt = 0;
      let prevInboxTop = 0;
      const maybeLoadOlder = () => {
        const now = Date.now();
        if (now - lastOlderAt > 450) {
          lastOlderAt = now;
          triggerLoadMoreInbox();
        }
      };

      inboxScroll.addEventListener("scroll", () => {
        const curTop = inboxScroll.scrollTop;
        const goingDown = curTop > prevInboxTop;
        const goingUp = curTop < prevInboxTop;
        prevInboxTop = curTop;

        const distBottom = inboxScroll.scrollHeight - curTop - inboxScroll.clientHeight;
        if (goingDown && distBottom < 220) {
          maybeLoadOlder();
        } else if (goingUp && curTop <= 40 && state.inboxCanNewer) {
          const now = Date.now();
          if (now - lastTopSyncAt > 900) {
            lastTopSyncAt = now;
            callbacks.onLoadOlderConversations("top");
          }
        }
      });

      // Also support wheeling down when the initial 20 rows fit on a large screen without a scrollbar yet
      inboxScroll.addEventListener("wheel", (e) => {
        if (e.deltaY > 0) {
          const distBottom =
            inboxScroll.scrollHeight - inboxScroll.scrollTop - inboxScroll.clientHeight;
          if (distBottom <= 40) {
            maybeLoadOlder();
          }
        }
      }, { passive: true });
    }

    mainCard.querySelectorAll(".mgm-tab").forEach((tabEl) => {
      tabEl.addEventListener("click", () => {
        state.tab = tabEl.getAttribute("data-tab");
        state.inboxRenderLimit = 20;
        renderMainCard(true);
      });
    });

    // Single delegated listener for all inbox rows (no per-row listener churn)
    mainCard.querySelector("#mgm-email-list").addEventListener("click", (e) => {
      const row = e.target.closest(".mgm-email-row");
      if (!row) return;
      const id = row.getAttribute("data-id");
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        e.stopPropagation();
        const action = actionBtn.getAttribute("data-action");
        if (action === "star") {
          if (state.starredIds.has(id)) state.starredIds.delete(id);
          else state.starredIds.add(id);
          saveSet("mgm_starred", state.starredIds);
          renderInboxRows(true);
        } else if (action === "select") {
          if (state.selectedIds.has(id)) state.selectedIds.delete(id);
          else state.selectedIds.add(id);
          renderInboxRows(true);
        }
        return;
      }
      openThreadView(id);
    });

    state.lastInboxSig = "";
  }

  function renderInboxRows(force = false) {
    if (!rootEl || state.view !== "inbox") return;
    const listEl = rootEl.querySelector("#mgm-email-list");
    if (!listEl) return;

    const filtered = getFilteredConversations();
    const visible = filtered.slice(0, state.inboxRenderLimit);
    const hasMoreLocal = filtered.length > visible.length;
    const hasMoreRemote =
      state.folder === "inbox" &&
      state.tab === "primary" &&
      !state.searchQuery.trim() &&
      state.inboxCanOlder &&
      filtered.length > 0;
    const showLoadMore = hasMoreLocal || hasMoreRemote;

    const sig =
      JSON.stringify(
        visible.map((c) => [
          c.id,
          c.name,
          c.snippet,
          c.time,
          c.unread,
          state.starredIds.has(c.id),
          state.selectedIds.has(c.id)
        ])
      ) + `|${filtered.length}|${showLoadMore}|${state.inboxLoadingMore}|${state.settings.lang}|${state.settings.workSubjects}`;

    if (!force && sig === state.lastInboxSig) return;
    state.lastInboxSig = sig;

    const rangeEl = rootEl.querySelector("#mgm-inbox-range");
    if (rangeEl) {
      const plus = hasMoreRemote ? "+" : "";
      rangeEl.textContent =
        visible.length > 0
          ? state.settings.lang === "vi"
            ? `1–${visible.length} trong số ${filtered.length}${plus}`
            : `1–${visible.length} of ${filtered.length}${plus}`
          : "0";
    }

    const loadMoreWrap = rootEl.querySelector("#mgm-inbox-load-more-wrap");
    const loadMoreLabel = rootEl.querySelector("#mgm-inbox-load-more-label");
    if (loadMoreWrap) {
      loadMoreWrap.style.display = showLoadMore ? "flex" : "none";
    }
    if (loadMoreLabel) {
      loadMoreLabel.textContent = state.inboxLoadingMore
        ? t("loadingMoreConversations")
        : t("loadMoreConversations");
    }

    const updatesBadge = rootEl.querySelector("#mgm-updates-badge");
    const updatesSubEl = rootEl.querySelector("#mgm-updates-sub");
    if (updatesBadge) {
      const uCount = getUnreadCount();
      updatesBadge.style.display = uCount > 0 ? "inline-block" : "none";
      updatesBadge.textContent = `${uCount} ${t("badgeNew").toLowerCase()}`;
    }
    if (updatesSubEl) {
      const firstU = state.conversations.find((c) => c.unread);
      updatesSubEl.textContent = firstU ? `${firstU.name} - ${firstU.snippet}` : t("tabUpdatesSub");
    }

    const selectAllBtn = rootEl.querySelector("#mgm-select-all");
    if (selectAllBtn) {
      const allSelected =
        visible.length > 0 && visible.every((c) => state.selectedIds.has(c.id));
      selectAllBtn.innerHTML = allSelected ? ICONS.checkboxChecked : ICONS.checkboxOutline;
    }

    if (visible.length === 0) {
      listEl.innerHTML = `<div class="mgm-empty-state">${escapeHtml(
        state.conversations.length === 0 ? t("loadingInbox") : t("noConversations")
      )}</div>`;
      return;
    }

    const inboxScrollEl = rootEl.querySelector(".mgm-inbox-scroll");
    const savedScrollTop = inboxScrollEl ? inboxScrollEl.scrollTop : 0;

    listEl.innerHTML = visible
      .map((conv) => {
        const isStarred = state.starredIds.has(conv.id);
        const isSelected = state.selectedIds.has(conv.id);
        const subject = I18N.getSubjectForConversation(
          conv,
          state.settings.lang,
          state.settings.workSubjects
        );

        return `
          <div class="mgm-email-row ${conv.unread ? "unread" : ""} ${isSelected ? "selected" : ""}" data-id="${escapeHtml(conv.id)}">
            <span class="mgm-row-spacer"></span>
            <button class="mgm-row-check" data-action="select" title="Select">
              ${isSelected ? ICONS.checkboxChecked : ICONS.checkboxOutline}
            </button>
            <button class="mgm-row-star" data-action="star" title="Star">
              ${isStarred ? ICONS.starFilled : ICONS.starOutline}
            </button>
            <div class="mgm-row-sender">${escapeHtml(conv.name)}</div>
            <div class="mgm-row-content">
              <span class="mgm-row-subject">${escapeHtml(subject)}</span>
              <span class="mgm-row-snippet">&nbsp;-&nbsp;${escapeHtml(conv.snippet)}</span>
            </div>
            <div class="mgm-row-time">${escapeHtml(conv.time || "Now")}</div>
            <div class="mgm-row-actions">
              <button class="mgm-icon-btn sm" data-action="noop" title="${escapeHtml(t("tooltipArchive"))}">${ICONS.archive}</button>
              <button class="mgm-icon-btn sm" data-action="noop" title="${escapeHtml(t("tooltipDelete"))}">${ICONS.trash}</button>
              <button class="mgm-icon-btn sm" data-action="noop" title="${escapeHtml(conv.unread ? t("tooltipRead") : t("tooltipUnread"))}">${conv.unread ? ICONS.markRead : ICONS.markUnread}</button>
              <button class="mgm-icon-btn sm" data-action="noop" title="${escapeHtml(t("tooltipSnooze"))}">${ICONS.snooze}</button>
            </div>
          </div>
        `;
      })
      .join("");

    if (inboxScrollEl && savedScrollTop > 0) {
      inboxScrollEl.scrollTop = savedScrollTop;
    }
  }

  function startThreadWatchTimers(threadId) {
    clearThreadWatchTimers();
    state.threadLoadingSince = Date.now();
    state.threadRetried = false;

    state.threadRetryTimer = setTimeout(() => {
      state.threadRetryTimer = null;
      if (
        state.view === "thread" &&
        state.activeThreadId === threadId &&
        (!state.thread.messages || state.thread.messages.length === 0) &&
        !state.threadRetried
      ) {
        state.threadRetried = true;
        callbacks.onOpenConversation(threadId);
        callbacks.onRefresh();
      }
    }, 2200);

    state.threadTimeoutTimer = setTimeout(() => {
      state.threadTimeoutTimer = null;
      if (
        state.view === "thread" &&
        state.activeThreadId === threadId &&
        (!state.thread.messages || state.thread.messages.length === 0)
      ) {
        renderThreadMessages(true);
      }
    }, 5200);
  }

  function openThreadView(threadId) {
    const existingConv = state.conversations.find((c) => c.id === threadId);
    clearPendingFiles();
    state.activeThreadId = threadId;
    state.view = "thread";
    state.replyOpen = true;
    state.hasRenderedMessagesForThread = false;
    state.lastRenderedMsgCount = 0;
    state.lastRenderedLastMsgId = "";
    state.collapsedCardKeys.clear();
    state.thread = {
      id: threadId,
      name: (existingConv && existingConv.name) || "",
      avatar: (existingConv && existingConv.avatar) || "",
      messages: [],
      status: "loading"
    };
    startThreadWatchTimers(threadId);
    callbacks.onOpenConversation(threadId);
    renderMainCard(true);
  }

  /* ======================== THREAD VIEW ======================== */
  function getActiveConvObj() {
    return (
      state.conversations.find((c) => c.id === state.activeThreadId) ||
      state.conversations.find((c) => c.id === state.thread.id) || {
        id: state.activeThreadId || "thread",
        name: state.thread.name || "Conversation",
        avatar: state.thread.avatar || ""
      }
    );
  }

  function renderThreadStructure(mainCard) {
    const conv = getActiveConvObj();
    const subject = I18N.getSubjectForConversation(
      conv,
      state.settings.lang,
      state.settings.workSubjects
    );
    const contactEmail = I18N.nameToEmail(conv.name);
    const filtered = getFilteredConversations();
    const currentIdx = filtered.findIndex((c) => c.id === conv.id);
    const counterText =
      currentIdx >= 0 ? `${currentIdx + 1} / ${filtered.length}` : `1 / ${Math.max(1, filtered.length)}`;

    mainCard.innerHTML = `
      <div class="mgm-toolbar">
        <div class="mgm-toolbar-left">
          <button class="mgm-icon-btn sm" id="mgm-back-btn" title="${escapeHtml(t("tooltipBack"))}">${ICONS.arrowBack}</button>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipArchive"))}">${ICONS.archive}</button>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipSpam"))}">${ICONS.report}</button>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipDelete"))}">${ICONS.trash}</button>
          <div class="mgm-toolbar-divider"></div>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipUnread"))}">${ICONS.markUnread}</button>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipSnooze"))}">${ICONS.snooze}</button>
          <button class="mgm-icon-btn sm" title="Labels">${ICONS.label}</button>
          <button class="mgm-icon-btn sm" title="More">${ICONS.moreVert}</button>
        </div>
        <div class="mgm-toolbar-right">
          <span class="mgm-page-range" id="mgm-thread-counter">${escapeHtml(counterText)}</span>
          <button class="mgm-icon-btn sm" id="mgm-prev-thread" title="Newer">${ICONS.chevronLeft}</button>
          <button class="mgm-icon-btn sm" id="mgm-next-thread" title="Older">${ICONS.chevronRight}</button>
        </div>
      </div>

      <div class="mgm-thread-scroll" id="mgm-thread-scroll">
        <div class="mgm-thread-header">
          <div class="mgm-thread-title-wrap">
            <h1 class="mgm-thread-subject" id="mgm-thread-subject">${escapeHtml(subject)}</h1>
            <span class="mgm-inbox-chip">${escapeHtml(t("inbox"))} &times;</span>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="mgm-icon-btn sm" title="Print all">${ICONS.print}</button>
            <button class="mgm-icon-btn sm" title="In new window">${ICONS.openInNew}</button>
          </div>
        </div>

        <div class="mgm-thread-subbar">
          <button class="mgm-load-older-btn" id="mgm-load-older-btn">
            ${ICONS.refresh}
            <span>${escapeHtml(t("loadOlder"))}</span>
          </button>
        </div>

        <div id="mgm-thread-messages"></div>

        <div class="mgm-thread-actions" id="mgm-thread-actions" style="display:${state.replyOpen ? "none" : "flex"}">
          <button class="mgm-pill-outline-btn" id="mgm-open-reply-btn">
            ${ICONS.reply}
            <span>${escapeHtml(t("reply"))}</span>
          </button>
          <button class="mgm-pill-outline-btn" id="mgm-open-forward-btn">
            ${ICONS.forward}
            <span>${escapeHtml(t("forward"))}</span>
          </button>
        </div>

        <div class="mgm-reply-box" id="mgm-reply-box" style="display:${state.replyOpen ? "block" : "none"}">
          <div class="mgm-reply-header">
            ${ICONS.reply}
            <span><strong>${escapeHtml(conv.name)}</strong> &lt;${escapeHtml(contactEmail)}&gt;</span>
          </div>
          <textarea
            class="mgm-reply-textarea"
            id="mgm-reply-textarea"
            placeholder="${escapeHtml(t("replyPlaceholder"))}"
          ></textarea>

          <div class="mgm-pending-attachments" id="mgm-pending-attachments" style="display:none;"></div>

          <div class="mgm-emoji-bar" id="mgm-emoji-bar" style="display:none;">
            ${["👍", "😊", "😂", "❤️", "🙏", "🔥", "👏", "😅", "🎉", "👌", "😢", "😮"]
              .map((em) => `<button type="button" class="mgm-emoji-pick">${em}</button>`)
              .join("")}
          </div>

          <div class="mgm-reply-footer">
            <div class="mgm-reply-footer-left">
              <div class="mgm-send-split">
                <button class="mgm-send-main" id="mgm-reply-send">${escapeHtml(t("send"))}</button>
                <button class="mgm-send-caret" title="More send options">${ICONS.arrowDropDown}</button>
              </div>
              <button class="mgm-icon-btn sm" title="Formatting options">${ICONS.textFormat}</button>
              <button class="mgm-icon-btn sm" id="mgm-reply-attach" title="${escapeHtml(t("tooltipAttach"))}">${ICONS.attach}</button>
              <button class="mgm-icon-btn sm" title="Insert link">${ICONS.link}</button>
              <button class="mgm-icon-btn sm" id="mgm-reply-emoji" title="Insert emoji">${ICONS.emoji}</button>
              <button class="mgm-icon-btn sm" title="Insert files using Drive">${ICONS.drive}</button>
              <button class="mgm-icon-btn sm" id="mgm-reply-photo" title="Insert photo">${ICONS.image}</button>
              <button class="mgm-icon-btn sm" title="Toggle confidential mode">${ICONS.lockClock}</button>
              <button class="mgm-icon-btn sm" title="Insert signature">${ICONS.signaturePen}</button>
              <button class="mgm-icon-btn sm" title="More options">${ICONS.moreVert}</button>
            </div>
            <button class="mgm-icon-btn sm" id="mgm-reply-discard" title="${escapeHtml(t("tooltipDiscard"))}">${ICONS.trash}</button>
          </div>
        </div>
      </div>
    `;

    mainCard.querySelector("#mgm-back-btn").addEventListener("click", () => {
      clearThreadWatchTimers();
      clearPendingFiles();
      state.view = "inbox";
      renderMainCard(true);
    });

    mainCard.querySelector("#mgm-prev-thread").addEventListener("click", () => {
      const list = getFilteredConversations();
      const idx = list.findIndex((c) => c.id === getActiveConvObj().id);
      if (idx > 0) openThreadView(list[idx - 1].id);
    });

    mainCard.querySelector("#mgm-next-thread").addEventListener("click", () => {
      const list = getFilteredConversations();
      const idx = list.findIndex((c) => c.id === getActiveConvObj().id);
      if (idx >= 0 && idx < list.length - 1) {
        openThreadView(list[idx + 1].id);
      }
    });

    const loadOlderBtn = mainCard.querySelector("#mgm-load-older-btn");
    loadOlderBtn.addEventListener("click", () => {
      if (loadOlderBtn.disabled) return;
      loadOlderBtn.disabled = true;
      const labelSpan = loadOlderBtn.querySelector("span");
      if (labelSpan) labelSpan.textContent = t("loadingOlder");
      callbacks.onLoadOlder();
      setTimeout(() => {
        if (loadOlderBtn.isConnected) {
          loadOlderBtn.disabled = false;
          if (labelSpan) labelSpan.textContent = t("loadOlder");
        }
      }, 750);
    });

    const openReply = () => {
      state.replyOpen = true;
      mainCard.querySelector("#mgm-thread-actions").style.display = "none";
      mainCard.querySelector("#mgm-reply-box").style.display = "block";
      const ta = mainCard.querySelector("#mgm-reply-textarea");
      if (ta) ta.focus();
    };

    mainCard.querySelector("#mgm-open-reply-btn").addEventListener("click", openReply);
    mainCard.querySelector("#mgm-open-forward-btn").addEventListener("click", openReply);

    const replyBox = mainCard.querySelector("#mgm-reply-box");
    const textarea = mainCard.querySelector("#mgm-reply-textarea");
    const sendBtnEl = mainCard.querySelector("#mgm-reply-send");
    const pendingHost = mainCard.querySelector("#mgm-pending-attachments");
    renderPendingAttachments();

    pendingHost.addEventListener("click", (e) => {
      const rmBtn = e.target.closest("[data-remove-pending]");
      if (rmBtn) {
        e.stopPropagation();
        removePendingFile(rmBtn.getAttribute("data-remove-pending"));
        return;
      }
      const prev = e.target.closest("[data-pending-preview]");
      if (prev) {
        openLightbox("image", prev.getAttribute("data-pending-preview"));
      }
    });

    // Support Ctrl+V image / file paste anywhere inside the thread view (messages or reply box)
    const threadScroll = mainCard.querySelector("#mgm-thread-scroll");
    const handlePasteFiles = (e) => {
      if (e.target && e.target.closest("input")) return;
      const cd = e.clipboardData;
      if (!cd) return;
      const plainText = (cd.getData("text/plain") || "").trim();
      const pasted = [];
      if (cd.items && cd.items.length > 0) {
        for (let i = 0; i < cd.items.length; i++) {
          if (cd.items[i].kind === "file") {
            const f = cd.items[i].getAsFile();
            if (f) pasted.push(f);
          }
        }
      }
      if (pasted.length === 0 && cd.files && cd.files.length > 0) {
        for (let i = 0; i < cd.files.length; i++) pasted.push(cd.files[i]);
      }
      const plainIsJustFilename =
        Boolean(plainText) && pasted.length === 1 && pasted[0].name === plainText;
      if (pasted.length > 0 && (!plainText || plainIsJustFilename)) {
        e.preventDefault();
        if (!state.replyOpen) openReply();
        const added = addPendingFiles(pasted);
        if (added > 0) showToast(t("pastedToast"));
      }
    };
    threadScroll.addEventListener("paste", handlePasteFiles);

    // Auto-load older messages smoothly when scrolling up to the top of a thread
    let prevThreadTop = 0;
    let lastOlderMsgAt = 0;
    threadScroll.addEventListener("scroll", () => {
      const curTop = threadScroll.scrollTop;
      const goingUp = curTop < prevThreadTop;
      if (
        goingUp &&
        prevThreadTop > 40 &&
        curTop <= 24 &&
        state.hasRenderedMessagesForThread &&
        state.thread.messages &&
        state.thread.messages.length >= 6
      ) {
        const now = Date.now();
        if (now - lastOlderMsgAt > 1100) {
          lastOlderMsgAt = now;
          callbacks.onLoadOlder();
        }
      }
      prevThreadTop = curTop;
    });

    // Support dragging & dropping images/files directly into the reply box
    let dragDepth = 0;
    replyBox.addEventListener("dragenter", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
        e.preventDefault();
        dragDepth++;
        replyBox.classList.add("drag-over");
      }
    });
    replyBox.addEventListener("dragover", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
        e.preventDefault();
      }
    });
    replyBox.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) replyBox.classList.remove("drag-over");
    });
    replyBox.addEventListener("drop", (e) => {
      dragDepth = 0;
      replyBox.classList.remove("drag-over");
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) {
        e.preventDefault();
        const added = addPendingFiles(files);
        if (added > 0) showToast(t("pastedToast"));
      }
    });

    let isSending = false;
    const doSend = async () => {
      if (isSending) return;
      const val = textarea.value.trim();
      const hasFiles = state.pendingFiles.length > 0;
      if (!val && !hasFiles) return;
      isSending = true;
      if (sendBtnEl) sendBtnEl.disabled = true;
      textarea.value = "";
      try {
        let ok = false;
        if (hasFiles) {
          const filesToSend = state.pendingFiles.map((item) => item.file);
          ok = await callbacks.onUploadFiles(filesToSend, val);
          if (ok) {
            clearPendingFiles();
            renderPendingAttachments();
          }
        } else {
          ok = await callbacks.onSendMessage(val);
        }

        if (ok) {
          showToast(t("sentToast"));
          setTimeout(() => {
            const scroller = rootEl && rootEl.querySelector("#mgm-thread-scroll");
            if (scroller) scroller.scrollTop = scroller.scrollHeight;
          }, 250);
        } else {
          textarea.value = val;
          showToast(hasFiles ? t("uploadFailedToast") : t("sendFailedToast"));
        }
      } catch {
        textarea.value = val;
        showToast(hasFiles ? t("uploadFailedToast") : t("sendFailedToast"));
      } finally {
        isSending = false;
        if (sendBtnEl && sendBtnEl.isConnected) sendBtnEl.disabled = false;
      }
    };

    const autoSizeTextarea = () => {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(220, Math.max(86, textarea.scrollHeight))}px`;
    };
    textarea.addEventListener("input", autoSizeTextarea);

    textarea.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter") {
        if (state.settings.enterToSend && !e.shiftKey) {
          e.preventDefault();
          doSend();
        } else if (!state.settings.enterToSend && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          doSend();
        }
      }
    });

    mainCard.querySelector("#mgm-reply-send").addEventListener("click", doSend);

    const triggerPick = (accept) => {
      const picker = rootEl.querySelector("#mgm-file-picker");
      if (picker) {
        picker.accept = accept || "";
        picker.click();
      }
    };
    mainCard.querySelector("#mgm-reply-attach").addEventListener("click", () => triggerPick(""));
    mainCard.querySelector("#mgm-reply-photo").addEventListener("click", () => triggerPick("image/*,video/*"));

    const emojiBar = mainCard.querySelector("#mgm-emoji-bar");
    mainCard.querySelector("#mgm-reply-emoji").addEventListener("click", () => {
      emojiBar.style.display = emojiBar.style.display === "none" ? "flex" : "none";
    });
    emojiBar.querySelectorAll(".mgm-emoji-pick").forEach((btn) => {
      btn.addEventListener("click", () => {
        const em = btn.textContent || "";
        const start = typeof textarea.selectionStart === "number" ? textarea.selectionStart : textarea.value.length;
        const end = typeof textarea.selectionEnd === "number" ? textarea.selectionEnd : textarea.value.length;
        textarea.value = textarea.value.slice(0, start) + em + textarea.value.slice(end);
        const nextPos = start + em.length;
        textarea.focus();
        try {
          textarea.setSelectionRange(nextPos, nextPos);
        } catch {
          // ignore
        }
        autoSizeTextarea();
      });
    });

    mainCard.querySelector("#mgm-reply-discard").addEventListener("click", () => {
      textarea.value = "";
      clearPendingFiles();
      renderPendingAttachments();
      state.replyOpen = false;
      mainCard.querySelector("#mgm-reply-box").style.display = "none";
      mainCard.querySelector("#mgm-thread-actions").style.display = "flex";
    });

    // Single delegated listener for all thread message cards, attachments & recovery actions
    mainCard.querySelector("#mgm-thread-messages").addEventListener("click", (e) => {
      if (e.target.closest("#mgm-retry-thread-btn")) {
        if (state.activeThreadId) {
          startThreadWatchTimers(state.activeThreadId);
          callbacks.onOpenConversation(state.activeThreadId);
        }
        callbacks.onRefresh();
        renderThreadMessages(true);
        return;
      }

      if (e.target.closest("#mgm-open-orig-btn")) {
        callbacks.onToggleExtension();
        return;
      }

      if (e.target.closest("[data-star-thread]")) {
        e.stopPropagation();
        const tid = getActiveConvObj().id;
        if (tid) {
          if (state.starredIds.has(tid)) state.starredIds.delete(tid);
          else state.starredIds.add(tid);
          saveSet("mgm_starred", state.starredIds);
          renderThreadMessages(true);
        }
        return;
      }

      const focusReplyBtn = e.target.closest("[data-focus-reply]");
      if (focusReplyBtn) {
        e.stopPropagation();
        state.replyOpen = true;
        const rb = rootEl && rootEl.querySelector("#mgm-reply-box");
        const act = rootEl && rootEl.querySelector("#mgm-thread-actions");
        if (rb) rb.style.display = "block";
        if (act) act.style.display = "none";
        const ta = rootEl && rootEl.querySelector("#mgm-reply-textarea");
        if (ta) {
          ta.focus();
          ta.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }

      const previewEl = e.target.closest("[data-preview-src]");
      if (previewEl) {
        openLightbox(
          previewEl.getAttribute("data-preview-type"),
          previewEl.getAttribute("data-preview-src")
        );
        return;
      }

      const head = e.target.closest("[data-toggle-card]");
      if (head && !e.target.closest("button")) {
        const key = head.getAttribute("data-toggle-card");
        if (state.collapsedCardKeys.has(key)) state.collapsedCardKeys.delete(key);
        else state.collapsedCardKeys.add(key);
        renderThreadMessages(true);
      }
    });

    state.lastThreadSig = "";
  }

  function renderThreadMessages(force = false) {
    if (!rootEl || state.view !== "thread") return;
    const container = rootEl.querySelector("#mgm-thread-messages");
    const scroller = rootEl.querySelector("#mgm-thread-scroll");
    if (!container || !scroller) return;

    const conv = getActiveConvObj();
    const msgs = state.thread.messages || [];

    // Keep thread subject and reply recipient synced if conversation info updated
    const subjectEl = rootEl.querySelector("#mgm-thread-subject");
    if (subjectEl) {
      const nextSubject = I18N.getSubjectForConversation(
        conv,
        state.settings.lang,
        state.settings.workSubjects
      );
      if (subjectEl.textContent !== nextSubject) {
        subjectEl.textContent = nextSubject;
      }
    }
    const replyHeaderSpan = rootEl.querySelector(".mgm-reply-header span");
    if (replyHeaderSpan && conv.name) {
      const nextEmail = I18N.nameToEmail(conv.name);
      const nextReplyHtml = `<strong>${escapeHtml(conv.name)}</strong> &lt;${escapeHtml(nextEmail)}&gt;`;
      if (replyHeaderSpan.innerHTML !== nextReplyHtml) {
        replyHeaderSpan.innerHTML = nextReplyHtml;
      }
    }
    const counterEl = rootEl.querySelector("#mgm-thread-counter");
    if (counterEl) {
      const filteredList = getFilteredConversations();
      const cIdx = filteredList.findIndex((c) => c.id === conv.id);
      const nextCounter =
        cIdx >= 0
          ? `${cIdx + 1} / ${filteredList.length}`
          : `1 / ${Math.max(1, filteredList.length)}`;
      if (counterEl.textContent !== nextCounter) {
        counterEl.textContent = nextCounter;
      }
    }

    const elapsed = state.threadLoadingSince ? Date.now() - state.threadLoadingSince : 0;
    let emptyMode = "ready";
    if (msgs.length === 0) {
      if (state.thread.status === "blocked_dialog") {
        emptyMode = "blocked_dialog";
      } else if (state.thread.status === "empty_thread" && elapsed >= 1500) {
        emptyMode = "empty_thread";
      } else if (state.threadLoadingSince > 0 && elapsed >= 5000) {
        emptyMode = "timed_out";
      } else {
        emptyMode = "loading";
      }
    }

    const isThreadStarred = state.starredIds.has(conv.id);
    const sig = JSON.stringify([
      conv.id,
      conv.name,
      isThreadStarred,
      emptyMode,
      msgs.map((m) => [m.id, m.isMine, m.senderName, m.text, m.quotedText, m.attachments.length, m.timeLabel]),
      state.settings.stealthAvatar,
      state.settings.stealthMedia,
      state.settings.lang,
      Array.from(state.collapsedCardKeys)
    ]);

    if (!force && sig === state.lastThreadSig) return;
    const wasNearBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48;
    const isFirstMessageRender = !state.hasRenderedMessagesForThread;
    const nextLastMsgId = msgs.length > 0 ? msgs[msgs.length - 1].id : "";
    const hasNewIncomingBottomMsg =
      msgs.length > state.lastRenderedMsgCount ||
      (Boolean(nextLastMsgId) && nextLastMsgId !== state.lastRenderedLastMsgId);
    state.lastThreadSig = sig;

    if (msgs.length === 0) {
      if (emptyMode === "empty_thread") {
        container.innerHTML = `<div class="mgm-empty-state">${escapeHtml(t("threadEmpty"))}</div>`;
        return;
      }
      if (emptyMode === "blocked_dialog" || emptyMode === "timed_out") {
        const noticeKey =
          emptyMode === "blocked_dialog" ? "threadBlockedDialog" : "threadLoadTimeout";
        container.innerHTML = `
          <div class="mgm-empty-state mgm-empty-actionable">
            <p class="mgm-empty-text">${escapeHtml(t(noticeKey))}</p>
            <div class="mgm-empty-actions">
              <button type="button" class="mgm-pill-outline-btn" id="mgm-retry-thread-btn">${escapeHtml(t("retryLoad"))}</button>
              <button type="button" class="mgm-pill-outline-btn mgm-pill-primary" id="mgm-open-orig-btn">${escapeHtml(t("openOriginalShort"))}</button>
            </div>
          </div>
        `;
        return;
      }
      container.innerHTML = `<div class="mgm-empty-state">${escapeHtml(t("loadingThread"))}</div>`;
      return;
    }

    const prevScrollHeight = scroller.scrollHeight;
    const prevScrollTop = scroller.scrollTop;
    const cards = groupMessagesToEmailCards(msgs);

    container.innerHTML = cards
      .map((card, idx) => {
        const isLast = idx === cards.length - 1;
        const isCollapsed = !isLast && state.collapsedCardKeys.has(card.key);
        const displayName = card.isMine ? t("me") : card.senderName;
        const displayEmail = card.isMine
          ? state.settings.myEmail
          : I18N.nameToEmail(card.senderName);
        const toLine = card.isMine ? `${t("to")} ${conv.name}` : t("toMe");
        const initial = card.isMine
          ? (state.settings.myEmail || "M")[0].toUpperCase()
          : I18N.getInitial(card.senderName);
        const avatarBg = I18N.getAvatarColor(displayName);
        const showPhoto = !state.settings.stealthAvatar && !card.isMine && card.senderAvatar;

        const firstSnippet =
          card.items.map((it) => it.text).filter(Boolean).join(" ") ||
          t("imageAttachment");

        const bodyHtml = card.items
          .map((item) => {
            const quoteHtml = item.quotedText
              ? `<div class="mgm-msg-quote">${escapeHtml(item.quotedText)}</div>`
              : "";
            const textHtml = item.text
              ? `<p class="mgm-msg-paragraph">${linkifyText(item.text)}</p>`
              : "";
            const attHtml = renderAttachments(item.attachments);
            return `${quoteHtml}${textHtml}${attHtml}`;
          })
          .join("");

        return `
          <article class="mgm-msg-card ${isCollapsed ? "collapsed" : ""}" data-card-key="${escapeHtml(card.key)}">
            <div class="mgm-msg-head" data-toggle-card="${escapeHtml(card.key)}">
              <div class="mgm-msg-avatar" style="background:${avatarBg}">
                ${showPhoto ? `<img src="${escapeHtml(card.senderAvatar)}" alt="" loading="lazy" decoding="async" />` : escapeHtml(initial)}
              </div>
              <div class="mgm-msg-meta">
                <div class="mgm-msg-sender-line">
                  <span class="mgm-msg-sender-name">${escapeHtml(displayName)}</span>
                  <span class="mgm-msg-sender-email">&lt;${escapeHtml(displayEmail)}&gt;</span>
                </div>
                ${
                  isCollapsed
                    ? `<div class="mgm-msg-collapsed-preview">${escapeHtml(firstSnippet)}</div>`
                    : `<div class="mgm-msg-to-line"><span>${escapeHtml(toLine)}</span>${ICONS.arrowDropDown}</div>`
                }
              </div>
              <div class="mgm-msg-head-right">
                <span class="mgm-msg-time">${escapeHtml(card.timeLabel || "")}</span>
                <button class="mgm-icon-btn sm" data-star-thread="1" title="Star">${isThreadStarred ? ICONS.starFilled : ICONS.starOutline}</button>
                <button class="mgm-icon-btn sm" data-focus-reply="1" title="${escapeHtml(t("reply"))}">${ICONS.reply}</button>
                <button class="mgm-icon-btn sm" title="More">${ICONS.moreVert}</button>
              </div>
            </div>
            ${isCollapsed ? "" : `<div class="mgm-msg-body">${bodyHtml}</div>`}
          </article>
        `;
      })
      .join("");

    state.hasRenderedMessagesForThread = true;
    state.lastRenderedMsgCount = msgs.length;
    state.lastRenderedLastMsgId = nextLastMsgId;
    if (isFirstMessageRender || (wasNearBottom && hasNewIncomingBottomMsg)) {
      scroller.scrollTop = scroller.scrollHeight;
    } else if (prevScrollTop < 120 && scroller.scrollHeight > prevScrollHeight) {
      // Preserve viewport anchor when older messages prepend above the current view
      scroller.scrollTop = prevScrollTop + (scroller.scrollHeight - prevScrollHeight);
    }
  }

  function renderAttachments(attachments) {
    if (!attachments || attachments.length === 0) return "";

    if (!state.settings.stealthMedia) {
      return `<div class="mgm-attachments">${attachments
        .map((att) => {
          const src = safeUrl(att.src);
          if (att.type === "image" && src) {
            return `<img class="mgm-inline-media" src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async" data-preview-type="image" data-preview-src="${escapeHtml(src)}" />`;
          }
          if (att.type === "video" && src) {
            return `<video class="mgm-inline-media" src="${escapeHtml(src)}" controls></video>`;
          }
          return renderAttachmentChip(att);
        })
        .join("")}</div>`;
    }

    return `<div class="mgm-attachments">${attachments.map(renderAttachmentChip).join("")}</div>`;
  }

  function renderAttachmentChip(att) {
    const badge =
      att.type === "image"
        ? `<span class="mgm-attachment-icon">IMG</span>`
        : att.type === "video"
        ? `<span class="mgm-attachment-icon vid">MP4</span>`
        : att.type === "audio"
        ? `<span class="mgm-attachment-icon aud">MP3</span>`
        : `<span class="mgm-attachment-icon doc">DOC</span>`;

    const href = safeUrl(att.href);
    if (att.type === "file" && href) {
      return `
        <a class="mgm-attachment-chip" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
          ${badge}
          <span class="mgm-attachment-info">
            <span class="mgm-attachment-name">${escapeHtml(att.name)}</span>
            <span class="mgm-attachment-sub">${escapeHtml(t("fileAttachment"))}</span>
          </span>
        </a>
      `;
    }

    const src = safeUrl(att.src);
    return `
      <div class="mgm-attachment-chip" data-preview-type="${escapeHtml(att.type)}" data-preview-src="${escapeHtml(src)}">
        ${badge}
        <span class="mgm-attachment-info">
          <span class="mgm-attachment-name">${escapeHtml(att.name)}</span>
          <span class="mgm-attachment-sub">${escapeHtml(t("attachmentClick"))}</span>
        </span>
      </div>
    `;
  }

  function openLightbox(type, src) {
    const cleanSrc = safeUrl(src);
    if (!rootEl || !cleanSrc) return;
    const host = rootEl.querySelector("#mgm-lightbox-host");
    if (!host) return;
    const mediaHtml =
      type === "video"
        ? `<video src="${escapeHtml(cleanSrc)}" controls autoplay></video>`
        : type === "audio"
        ? `<audio src="${escapeHtml(cleanSrc)}" controls autoplay></audio>`
        : `<img src="${escapeHtml(cleanSrc)}" alt="Preview" />`;

    host.innerHTML = `
      <div class="mgm-lightbox" id="mgm-lightbox">
        <a class="mgm-lightbox-open" href="${escapeHtml(cleanSrc)}" target="_blank" rel="noopener noreferrer" title="Open in new tab">${ICONS.openInNew}</a>
        <button class="mgm-lightbox-close" id="mgm-lightbox-close">${ICONS.close}</button>
        ${mediaHtml}
      </div>
    `;

    const close = () => {
      host.innerHTML = "";
    };
    host.querySelector("#mgm-lightbox-close").addEventListener("click", close);
    host.querySelector("#mgm-lightbox").addEventListener("click", (e) => {
      if (e.target.id === "mgm-lightbox") close();
    });
  }

  /* ======================== QUICK SETTINGS DRAWER ======================== */
  function renderSettingsDrawer() {
    if (!rootEl) return;
    const drawer = rootEl.querySelector("#mgm-settings-drawer");
    if (!drawer) return;

    if (!state.settingsOpen) {
      drawer.style.display = "none";
      drawer.innerHTML = "";
      return;
    }

    drawer.style.display = "flex";
    drawer.innerHTML = `
      <div class="mgm-settings-header">
        <span>${escapeHtml(t("quickSettings"))}</span>
        <button class="mgm-icon-btn sm" id="mgm-close-drawer">${ICONS.close}</button>
      </div>
      <div class="mgm-settings-body">
        <button class="mgm-setting-btn-primary" id="mgm-btn-switch-messenger">
          ${escapeHtml(t("switchToMessenger"))}
        </button>

        <div class="mgm-setting-col">
          <label for="mgm-set-theme">${escapeHtml(t("settingTheme"))}</label>
          <select class="mgm-setting-select" id="mgm-set-theme">
            <option value="light" ${state.settings.theme !== "dark" ? "selected" : ""}>${escapeHtml(t("themeLight"))}</option>
            <option value="dark" ${state.settings.theme === "dark" ? "selected" : ""}>${escapeHtml(t("themeDark"))}</option>
          </select>
        </div>

        <div class="mgm-setting-col">
          <label for="mgm-set-lang">${escapeHtml(t("settingLang"))}</label>
          <select class="mgm-setting-select" id="mgm-set-lang">
            <option value="vi" ${state.settings.lang === "vi" ? "selected" : ""}>Tiếng Việt</option>
            <option value="en" ${state.settings.lang === "en" ? "selected" : ""}>English (US)</option>
          </select>
        </div>

        <label class="mgm-setting-row">
          <span>${escapeHtml(t("settingStealthAvatar"))}</span>
          <input type="checkbox" id="mgm-set-avatar" ${state.settings.stealthAvatar ? "checked" : ""} />
        </label>

        <label class="mgm-setting-row">
          <span>${escapeHtml(t("settingStealthMedia"))}</span>
          <input type="checkbox" id="mgm-set-media" ${state.settings.stealthMedia ? "checked" : ""} />
        </label>

        <label class="mgm-setting-row">
          <span>${escapeHtml(t("settingEnterSend"))}</span>
          <input type="checkbox" id="mgm-set-enter" ${state.settings.enterToSend ? "checked" : ""} />
        </label>

        <label class="mgm-setting-row">
          <span>${escapeHtml(t("settingWorkSubjects"))}</span>
          <input type="checkbox" id="mgm-set-subjects" ${state.settings.workSubjects ? "checked" : ""} />
        </label>

        <div class="mgm-setting-col">
          <label for="mgm-set-email">${escapeHtml(t("settingMyEmail"))}</label>
          <input type="text" class="mgm-setting-input" id="mgm-set-email" value="${escapeHtml(state.settings.myEmail)}" />
        </div>
      </div>
    `;

    drawer.querySelector("#mgm-close-drawer").addEventListener("click", () => {
      state.settingsOpen = false;
      renderSettingsDrawer();
    });

    drawer.querySelector("#mgm-btn-switch-messenger").addEventListener("click", () => {
      callbacks.onToggleExtension();
    });

    const rebuildShellPreservingDraft = () => {
      const prevTa = rootEl && rootEl.querySelector("#mgm-reply-textarea");
      const savedDraft = prevTa ? prevTa.value : "";
      renderShell();
      bindShellEvents();
      if (savedDraft) {
        const nextTa = rootEl && rootEl.querySelector("#mgm-reply-textarea");
        if (nextTa) nextTa.value = savedDraft;
      }
    };

    const patch = (partial) => {
      state.settings = { ...state.settings, ...partial };
      callbacks.onUpdateSettings(partial);
      rebuildShellPreservingDraft();
    };

    drawer.querySelector("#mgm-set-theme").addEventListener("change", (e) => patch({ theme: e.target.value }));
    drawer.querySelector("#mgm-set-lang").addEventListener("change", (e) => patch({ lang: e.target.value }));
    drawer.querySelector("#mgm-set-avatar").addEventListener("change", (e) => patch({ stealthAvatar: e.target.checked }));
    drawer.querySelector("#mgm-set-media").addEventListener("change", (e) => patch({ stealthMedia: e.target.checked }));
    drawer.querySelector("#mgm-set-enter").addEventListener("change", (e) => patch({ enterToSend: e.target.checked }));
    drawer.querySelector("#mgm-set-subjects").addEventListener("change", (e) => patch({ workSubjects: e.target.checked }));
    drawer.querySelector("#mgm-set-email").addEventListener("change", (e) => {
      const val = e.target.value.trim() || globalThis.MGM_DEFAULT_SETTINGS.myEmail;
      patch({ myEmail: val });
    });
  }

  /* ======================== DATA SYNC ENTRYPOINT ======================== */
  function updateData(conversations, thread, scrollState = null) {
    const prevCount = state.conversations.length;
    state.conversations = conversations || [];
    if (state.conversations.length > prevCount && state.inboxLoadingMore) {
      state.inboxLoadingMore = false;
      if (state.inboxLoadMoreTimer) {
        clearTimeout(state.inboxLoadMoreTimer);
        state.inboxLoadMoreTimer = null;
      }
    }
    if (scrollState) {
      state.inboxCanNewer = Boolean(scrollState.canScrollNewer);
      state.inboxCanOlder = Boolean(scrollState.canScrollOlder);
    }
    if (thread !== null && thread !== undefined) {
      const incomingThread = thread;

      // While switching threads, avoid briefly flashing the previous thread's messages
      const isSwitchingStaleThread =
        state.view === "thread" &&
        state.activeThreadId &&
        incomingThread.id &&
        incomingThread.id !== state.activeThreadId &&
        state.threadLoadingSince > 0 &&
        Date.now() - state.threadLoadingSince < 1800;

      if (!isSwitchingStaleThread) {
        if (
          state.view === "thread" &&
          incomingThread.id &&
          incomingThread.id !== state.activeThreadId
        ) {
          state.activeThreadId = incomingThread.id;
          state.hasRenderedMessagesForThread = false;
          state.lastRenderedMsgCount = 0;
          state.lastRenderedLastMsgId = "";
        }
        state.thread = incomingThread;
        if (state.thread.messages && state.thread.messages.length > 0) {
          state.threadLoadingSince = 0;
          clearThreadWatchTimers();
        }
      }

      if (!state.activeThreadId && state.thread.id) {
        state.activeThreadId = state.thread.id;
      }
    }

    if (!rootEl) return;
    updateSidebarBadges();

    if (state.view === "inbox") {
      const newerBtn = rootEl.querySelector("#mgm-inbox-newer");
      const olderBtn = rootEl.querySelector("#mgm-inbox-older");
      if (newerBtn) newerBtn.classList.toggle("mgm-toolbar-disabled", !state.inboxCanNewer);
      if (olderBtn) olderBtn.classList.toggle("mgm-toolbar-disabled", !state.inboxCanOlder);
      renderInboxRows(false);
    } else {
      renderThreadMessages(false);
    }
  }

  function getCurrentView() {
    return state.view;
  }

  function applySettings(newSettings) {
    state.settings = { ...state.settings, ...newSettings };
    if (rootEl) {
      const prevTa = rootEl.querySelector("#mgm-reply-textarea");
      const savedDraft = prevTa ? prevTa.value : "";
      renderShell();
      bindShellEvents();
      if (savedDraft) {
        const nextTa = rootEl.querySelector("#mgm-reply-textarea");
        if (nextTa) nextTa.value = savedDraft;
      }
    }
  }

  return {
    mount,
    unmount,
    updateData,
    applySettings,
    getUnreadCount,
    getCurrentView
  };
})();
