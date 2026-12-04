/* ============================================================================
   Mess2Mail — 100% Authentic Gmail 2025-2026 Material 3 Interactive Renderer
   ============================================================================ */

window.MGM_RENDERER = (() => {
  const ICONS = window.MGM_ICONS;
  const I18N = window.MGM_I18N;
  const ROOT_ID = "mgm-root";

  const state = {
    view: "inbox", // "inbox" | "thread"
    folder: "inbox", // "inbox" | "starred" | "snoozed" | "sent" | "drafts"
    tab: "primary", // "primary" | "promotions" | "social" | "updates"
    sidebarCollapsed: false,
    drawerMode: null, // null | "settings" | "gemini"
    composeOpen: false,
    composeMinimized: false,
    threadSummaryOpen: false,
    searchQuery: "",
    activeThreadId: null,
    conversations: [],
    thread: { id: null, name: "", avatar: "", messages: [] },
    selectedIds: new Set(),
    starredIds: new Set(loadJsonArray("mgm_starred")),
    archivedIds: new Set(loadJsonArray("mgm_archived")),
    snoozedIds: new Set(loadJsonArray("mgm_snoozed")),
    readOverrides: loadJsonObj("mgm_read_overrides"),
    drafts: loadJsonObj("mgm_drafts"),
    collapsedCardKeys: new Set(),
    replyOpen: true,
    settings: { ...globalThis.MGM_DEFAULT_SETTINGS },
    lastInboxSig: "",
    lastThreadSig: "",
    toastTimer: null
  };

  let callbacks = {
    onOpenConversation: () => {},
    onSendMessage: async () => false,
    onUploadFiles: async () => false,
    onLoadOlder: () => {},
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

  function loadJsonObj(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch {
      return {};
    }
  }

  function saveSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch {
      // ignore storage quota errors
    }
  }

  function saveDrafts() {
    try {
      localStorage.setItem("mgm_drafts", JSON.stringify(state.drafts));
    } catch {
      // ignore
    }
  }

  function saveReadOverrides() {
    try {
      localStorage.setItem("mgm_read_overrides", JSON.stringify(state.readOverrides));
    } catch {
      // ignore
    }
  }

  function isConvUnread(conv) {
    const ov = state.readOverrides[conv.id];
    if (ov && ov.snippet === conv.snippet) {
      return Boolean(ov.unread);
    }
    return Boolean(conv.unread);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
    }, 2600);
  }

  function getFilteredConversations() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.conversations.filter((conv) => {
      if (state.folder === "starred" && !state.starredIds.has(conv.id)) return false;
      if (state.folder === "snoozed" && !state.snoozedIds.has(conv.id)) return false;
      if (state.folder === "drafts" && !(state.drafts[conv.id] || "").trim()) return false;
      if (state.folder === "purchases") return false;
      if (state.folder === "sent") {
        const s = (conv.snippet || "").toLowerCase();
        if (!s.startsWith("you:") && !s.startsWith("bạn:")) {
          return false;
        }
      }

      if (state.folder === "inbox") {
        if (state.tab === "promotions") {
          if (!state.archivedIds.has(conv.id)) return false;
        } else {
          if (state.archivedIds.has(conv.id)) return false;
          if (state.tab === "social") {
            const isGroup =
              conv.name.includes(",") ||
              conv.name.toLowerCase().includes("nhóm") ||
              conv.name.toLowerCase().includes("group");
            if (!isGroup) return false;
          } else if (state.tab === "updates") {
            if (!isConvUnread(conv)) return false;
          }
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
    return state.conversations.filter((c) => isConvUnread(c) && !state.archivedIds.has(c.id)).length;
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

  function buildLocalThreadSummary() {
    const msgs = state.thread.messages || [];
    if (msgs.length === 0) return t("loadingThread");
    const lastTwo = msgs
      .filter((m) => m.text)
      .slice(-2)
      .map((m) => `${m.isMine ? t("me") : m.senderName}: "${m.text.slice(0, 90)}"`);
    if (state.settings.lang === "en") {
      return `This thread has ${msgs.length} messages. Latest points: ${lastTwo.join(" · ") || "Attachment shared."}`;
    }
    return `Chuỗi thư gồm ${msgs.length} tin nhắn. Nội dung gần nhất: ${lastTwo.join(" · ") || "Có tệp đính kèm được chia sẻ."}`;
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

  function unmount() {
    if (rootEl && rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
    rootEl = null;
    state.lastInboxSig = "";
    state.lastThreadSig = "";
  }

  function renderShell() {
    if (!rootEl) return;
    const myInitial = (state.settings.myEmail || "U")[0].toUpperCase();
    const showRail = Boolean(state.settings.showLeftRail);

    rootEl.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    rootEl.classList.toggle("mgm-dark", state.settings.theme === "dark");

    rootEl.innerHTML = `
      ${
        showRail
          ? `<aside class="mgm-app-rail">
              <button class="mgm-icon-btn" id="mgm-menu-btn" title="Menu">${ICONS.menu}</button>
              <div class="mgm-app-rail-item active" id="mgm-rail-mail" title="${escapeHtml(t("railMail"))}">
                <div class="mgm-app-rail-pill">
                  ${ICONS.railMail}
                  <span class="mgm-rail-badge" id="mgm-rail-badge" style="display:none"></span>
                </div>
                <span class="mgm-app-rail-label">${escapeHtml(t("railMail"))}</span>
              </div>
              <div class="mgm-app-rail-item" title="${escapeHtml(t("railChat"))}">
                <div class="mgm-app-rail-pill">${ICONS.railChat}</div>
                <span class="mgm-app-rail-label">${escapeHtml(t("railChat"))}</span>
              </div>
              <div class="mgm-app-rail-item" title="${escapeHtml(t("railMeet"))}">
                <div class="mgm-app-rail-pill">${ICONS.railMeet}</div>
                <span class="mgm-app-rail-label">${escapeHtml(t("railMeet"))}</span>
              </div>
            </aside>`
          : ""
      }

      <div class="mgm-shell-right">
        <!-- TOP HEADER (exact live mail.google.com layout & order) -->
        <header class="mgm-header">
          <div class="mgm-header-left">
            ${
              showRail
                ? ""
                : `<button class="mgm-hamburger-btn" id="mgm-menu-btn" title="Main menu">${ICONS.menu}</button>`
            }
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
              <button class="mgm-filter-icon-btn" id="mgm-filter-btn" title="Show search options">${ICONS.tune}</button>
            </div>
          </div>

          <div class="mgm-header-right">
            <button class="mgm-icon-btn mgm-hdr-gap-8" id="mgm-help-btn" title="Support">${ICONS.help}</button>
            <button class="mgm-icon-btn mgm-hdr-gap-8" id="mgm-settings-btn" title="${escapeHtml(t("tooltipSettings"))}">${ICONS.settings}</button>
            <button class="mgm-gemini-btn mgm-hdr-gap-12" id="mgm-gemini-btn" title="${escapeHtml(t("askGemini"))}">${ICONS.geminiSpark}</button>
            <button class="mgm-upgrade-btn mgm-hdr-gap-12" id="mgm-upgrade-btn" title="${escapeHtml(t("upgrade"))}">${escapeHtml(t("upgrade"))}</button>
            <button class="mgm-icon-btn mgm-hdr-gap-8" id="mgm-apps-btn" title="Google apps">${ICONS.apps}</button>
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
                <span class="mgm-nav-icon">${state.folder === "inbox" ? ICONS.inboxActive : ICONS.inbox}</span>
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
                <span class="mgm-nav-count" id="mgm-drafts-count"></span>
              </div>
              <div class="mgm-nav-item ${state.folder === "purchases" ? "active" : ""}" data-folder="purchases">
                <span class="mgm-nav-icon">${ICONS.purchases}</span>
                <span class="mgm-nav-label">${escapeHtml(t("purchases"))}</span>
              </div>
              <div class="mgm-nav-item" id="mgm-more-nav">
                <span class="mgm-nav-icon">${ICONS.expandMore}</span>
                <span class="mgm-nav-label">${escapeHtml(t("more"))}</span>
              </div>
            </nav>

            <div class="mgm-labels-header">
              <span>${escapeHtml(t("labels"))}</span>
              <button class="mgm-icon-btn sm" id="mgm-add-label-btn" title="Create new label">${ICONS.plus}</button>
            </div>
          </aside>

          <!-- MAIN WHITE CONTENT CARD -->
          <main class="mgm-main-card" id="mgm-main-card"></main>

          <!-- RIGHT SIDE DRAWER (Quick Settings OR Gemini Side Panel) -->
          <aside class="mgm-settings-drawer" id="mgm-settings-drawer" style="display:${state.drawerMode ? "flex" : "none"}"></aside>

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

      <!-- COMPOSE MODAL CONTAINER -->
      <div id="mgm-compose-host"></div>

      <!-- LIGHTBOX CONTAINER -->
      <div id="mgm-lightbox-host"></div>

      <!-- HIDDEN FILE INPUT -->
      <input type="file" id="mgm-file-picker" multiple style="display:none" />

      <!-- TOAST -->
      <div class="mgm-toast" id="mgm-toast"></div>
    `;

    renderMainCard(true);
    renderSideDrawer();
    if (state.composeOpen) renderComposeModal();
    updateSidebarBadges();
  }

  function bindShellEvents() {
    if (!rootEl) return;

    const menuBtn = rootEl.querySelector("#mgm-menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        rootEl.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
      });
    }

    const goHome = () => {
      state.view = "inbox";
      state.folder = "inbox";
      state.searchQuery = "";
      const inp = rootEl.querySelector("#mgm-search-input");
      if (inp) inp.value = "";
      updateActiveNav();
      renderMainCard(true);
    };

    rootEl.querySelector("#mgm-brand-btn").addEventListener("click", goHome);
    const railMail = rootEl.querySelector("#mgm-rail-mail");
    if (railMail) railMail.addEventListener("click", goHome);

    const searchInput = rootEl.querySelector("#mgm-search-input");
    const searchClear = rootEl.querySelector("#mgm-search-clear");
    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      searchClear.style.display = state.searchQuery ? "inline-flex" : "none";
      if (state.view !== "inbox") {
        state.view = "inbox";
        renderMainCard(true);
      } else {
        renderInboxRows(true);
      }
    });

    searchClear.addEventListener("click", () => {
      state.searchQuery = "";
      searchInput.value = "";
      searchClear.style.display = "none";
      renderInboxRows(true);
    });

    const toggleDrawer = (mode) => {
      state.drawerMode = state.drawerMode === mode ? null : mode;
      renderSideDrawer();
    };

    rootEl.querySelector("#mgm-settings-btn").addEventListener("click", () => toggleDrawer("settings"));
    rootEl.querySelector("#mgm-user-avatar").addEventListener("click", () => toggleDrawer("settings"));
    rootEl.querySelector("#mgm-gemini-btn").addEventListener("click", () => toggleDrawer("gemini"));

    rootEl.querySelector("#mgm-compose-btn").addEventListener("click", () => {
      state.composeOpen = true;
      state.composeMinimized = false;
      renderComposeModal();
    });

    rootEl.querySelectorAll(".mgm-nav-item[data-folder]").forEach((item) => {
      item.addEventListener("click", () => {
        state.folder = item.getAttribute("data-folder");
        state.view = "inbox";
        updateActiveNav();
        renderMainCard(true);
      });
    });

    rootEl.querySelector("#mgm-file-picker").addEventListener("change", async (e) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        const ok = await callbacks.onUploadFiles(files);
        if (ok) showToast(t("sentToast"));
        e.target.value = "";
      }
    });
  }

  function updateActiveNav() {
    if (!rootEl) return;
    rootEl.querySelectorAll(".mgm-nav-item[data-folder]").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-folder") === state.folder);
    });
  }

  function updateSidebarBadges() {
    if (!rootEl) return;
    const unread = getUnreadCount();
    const inboxCount = rootEl.querySelector("#mgm-inbox-count");
    if (inboxCount) inboxCount.textContent = unread > 0 ? String(unread) : "";

    const railBadge = rootEl.querySelector("#mgm-rail-badge");
    if (railBadge) {
      railBadge.style.display = unread > 0 ? "inline-flex" : "none";
      railBadge.textContent = unread > 99 ? "99+" : String(unread);
    }

    const draftNum = Object.values(state.drafts).filter((v) => v && v.trim()).length;
    const draftsCount = rootEl.querySelector("#mgm-drafts-count");
    if (draftsCount) draftsCount.textContent = draftNum > 0 ? String(draftNum) : "";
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
    const firstUnread = state.conversations.find((c) => isConvUnread(c));
    const updatesSub = firstUnread ? `${firstUnread.name} — ${firstUnread.snippet}` : t("tabUpdatesSub");

    mainCard.innerHTML = `
      <div class="mgm-toolbar">
        <div class="mgm-toolbar-left">
          <div class="mgm-split-btn">
            <button class="mgm-icon-btn sm" id="mgm-select-all" title="Select">${ICONS.checkboxOutline}</button>
            <button class="mgm-caret-tiny" id="mgm-select-caret" title="Select options">${ICONS.arrowDropDown}</button>
          </div>
          <button class="mgm-icon-btn sm" id="mgm-refresh-btn" title="${escapeHtml(t("tooltipRefresh"))}">${ICONS.refresh}</button>
          <button class="mgm-icon-btn sm" id="mgm-more-toolbar" title="More">${ICONS.moreVert}</button>
        </div>
        <div class="mgm-toolbar-right">
          <span class="mgm-page-range" id="mgm-inbox-range">${escapeHtml(rangeText)}</span>
          <button class="mgm-icon-btn sm mgm-toolbar-disabled" title="Newer">${ICONS.chevronLeft}</button>
          <button class="mgm-icon-btn sm" title="Older">${ICONS.chevronRight}</button>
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
      const visible = getFilteredConversations();
      const allSelected = visible.length > 0 && visible.every((c) => state.selectedIds.has(c.id));
      if (allSelected) state.selectedIds.clear();
      else visible.forEach((c) => state.selectedIds.add(c.id));
      renderInboxRows(true);
    });

    mainCard.querySelector("#mgm-refresh-btn").addEventListener("click", () => {
      callbacks.onRefresh();
      showToast(t("syncToast"));
    });

    mainCard.querySelectorAll(".mgm-tab").forEach((tabEl) => {
      tabEl.addEventListener("click", () => {
        state.tab = tabEl.getAttribute("data-tab");
        renderMainCard(true);
      });
    });

    state.lastInboxSig = "";
  }

  function renderInboxRows(force = false) {
    if (!rootEl || state.view !== "inbox") return;
    const listEl = rootEl.querySelector("#mgm-email-list");
    if (!listEl) return;

    const filtered = getFilteredConversations();
    const sig =
      JSON.stringify(
        filtered.map((c) => [
          c.id,
          c.name,
          c.snippet,
          c.time,
          isConvUnread(c),
          state.starredIds.has(c.id),
          state.selectedIds.has(c.id)
        ])
      ) + `|${state.settings.lang}|${state.settings.workSubjects}`;

    if (!force && sig === state.lastInboxSig) return;
    state.lastInboxSig = sig;

    const rangeEl = rootEl.querySelector("#mgm-inbox-range");
    if (rangeEl) {
      rangeEl.textContent =
        filtered.length > 0
          ? state.settings.lang === "vi"
            ? `1–${filtered.length} trong số ${filtered.length}`
            : `1–${filtered.length} of ${filtered.length}`
          : "0";
    }

    const updatesBadge = rootEl.querySelector("#mgm-updates-badge");
    const updatesSubEl = rootEl.querySelector("#mgm-updates-sub");
    if (updatesBadge) {
      const uCount = getUnreadCount();
      updatesBadge.style.display = uCount > 0 ? "inline-block" : "none";
      updatesBadge.textContent = `${uCount} ${t("badgeNew").toLowerCase()}`;
    }
    if (updatesSubEl) {
      const firstU = state.conversations.find((c) => isConvUnread(c));
      updatesSubEl.textContent = firstU ? `${firstU.name} — ${firstU.snippet}` : t("tabUpdatesSub");
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="mgm-empty-state">${escapeHtml(
        state.conversations.length === 0 ? t("loadingInbox") : t("noConversations")
      )}</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((conv) => {
        const isStarred = state.starredIds.has(conv.id);
        const isUnread = isConvUnread(conv);
        const isSelected = state.selectedIds.has(conv.id);
        const subject = I18N.getSubjectForConversation(
          conv,
          state.settings.lang,
          state.settings.workSubjects
        );
        const draftPrefix = (state.drafts[conv.id] || "").trim()
          ? `<span style="color:#d93025;font-weight:400;margin-right:6px;">${escapeHtml(t("drafts"))}</span>`
          : "";

        return `
          <div class="mgm-email-row ${isUnread ? "unread" : ""} ${isSelected ? "selected" : ""}" data-id="${escapeHtml(conv.id)}">
            <span class="mgm-row-spacer"></span>
            <button class="mgm-row-check" data-action="select" title="Select">
              ${isSelected ? ICONS.checkboxChecked : ICONS.checkboxOutline}
            </button>
            <button class="mgm-row-star" data-action="star" title="Star">
              ${isStarred ? ICONS.starFilled : ICONS.starOutline}
            </button>
            <div class="mgm-row-sender">${draftPrefix}${escapeHtml(conv.name)}</div>
            <div class="mgm-row-content">
              <span class="mgm-row-subject">${escapeHtml(subject)}</span>
              <span class="mgm-row-snippet">&nbsp;-&nbsp;${escapeHtml(conv.snippet)}</span>
            </div>
            <div class="mgm-row-time">${escapeHtml(conv.time || "Now")}</div>
            <div class="mgm-row-actions">
              <button class="mgm-icon-btn sm" data-action="archive" title="${escapeHtml(t("tooltipArchive"))}">${ICONS.archive}</button>
              <button class="mgm-icon-btn sm" data-action="delete" title="${escapeHtml(t("tooltipDelete"))}">${ICONS.trash}</button>
              <button class="mgm-icon-btn sm" data-action="toggle-unread" title="${escapeHtml(isUnread ? t("tooltipRead") : t("tooltipUnread"))}">${isUnread ? ICONS.markRead : ICONS.markUnread}</button>
              <button class="mgm-icon-btn sm" data-action="snooze" title="${escapeHtml(t("tooltipSnooze"))}">${ICONS.snooze}</button>
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll(".mgm-email-row").forEach((row) => {
      const id = row.getAttribute("data-id");

      row.addEventListener("click", (e) => {
        const actionBtn = e.target.closest("[data-action]");
        if (actionBtn) {
          e.stopPropagation();
          handleRowAction(id, actionBtn.getAttribute("data-action"));
          return;
        }
        openThreadView(id);
      });
    });
  }

  function handleRowAction(id, action) {
    if (action === "star") {
      if (state.starredIds.has(id)) state.starredIds.delete(id);
      else state.starredIds.add(id);
      saveSet("mgm_starred", state.starredIds);
      renderInboxRows(true);
    } else if (action === "select") {
      if (state.selectedIds.has(id)) state.selectedIds.delete(id);
      else state.selectedIds.add(id);
      renderInboxRows(true);
    } else if (action === "toggle-unread") {
      const conv = state.conversations.find((c) => c.id === id);
      if (conv) {
        state.readOverrides[id] = {
          unread: !isConvUnread(conv),
          snippet: conv.snippet || ""
        };
        saveReadOverrides();
        renderInboxRows(true);
        updateSidebarBadges();
      }
    } else if (action === "archive" || action === "delete") {
      if (action === "archive" && state.archivedIds.has(id)) {
        state.archivedIds.delete(id);
      } else {
        state.archivedIds.add(id);
      }
      saveSet("mgm_archived", state.archivedIds);
      renderInboxRows(true);
      updateSidebarBadges();
    } else if (action === "snooze") {
      if (state.snoozedIds.has(id)) state.snoozedIds.delete(id);
      else state.snoozedIds.add(id);
      saveSet("mgm_snoozed", state.snoozedIds);
      renderInboxRows(true);
    }
  }

  function openThreadView(threadId) {
    state.activeThreadId = threadId;
    state.view = "thread";
    state.replyOpen = true;
    state.threadSummaryOpen = false;
    state.collapsedCardKeys.clear();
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
    const draftVal = state.drafts[conv.id] || "";

    mainCard.innerHTML = `
      <div class="mgm-toolbar">
        <div class="mgm-toolbar-left">
          <button class="mgm-icon-btn sm" id="mgm-back-btn" title="${escapeHtml(t("tooltipBack"))}">${ICONS.arrowBack}</button>
          <button class="mgm-icon-btn sm" id="mgm-thread-archive" title="${escapeHtml(t("tooltipArchive"))}">${ICONS.archive}</button>
          <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipSpam"))}">${ICONS.report}</button>
          <button class="mgm-icon-btn sm" id="mgm-thread-delete" title="${escapeHtml(t("tooltipDelete"))}">${ICONS.trash}</button>
          <div class="mgm-toolbar-divider"></div>
          <button class="mgm-icon-btn sm" id="mgm-thread-unread" title="${escapeHtml(t("tooltipUnread"))}">${ICONS.markUnread}</button>
          <button class="mgm-icon-btn sm" id="mgm-thread-snooze" title="${escapeHtml(t("tooltipSnooze"))}">${ICONS.snooze}</button>
          <button class="mgm-icon-btn sm" title="Labels">${ICONS.label}</button>
          <button class="mgm-icon-btn sm" title="More">${ICONS.moreVert}</button>
        </div>
        <div class="mgm-toolbar-right">
          <span class="mgm-page-range">${escapeHtml(counterText)}</span>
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
          <button class="mgm-gemini-pill" id="mgm-summarize-btn">
            ${ICONS.geminiSparkSmall}
            <span>${escapeHtml(t("summarizeEmail"))}</span>
          </button>
          <button class="mgm-load-older-btn" id="mgm-load-older-btn">
            ${ICONS.refresh}
            <span>${escapeHtml(t("loadOlder"))}</span>
          </button>
        </div>

        <div class="mgm-gemini-summary-box" id="mgm-summary-box" style="display:${state.threadSummaryOpen ? "block" : "none"}"></div>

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
          >${escapeHtml(draftVal)}</textarea>

          <div id="mgm-emoji-bar" style="display:none;padding:4px 16px 8px;gap:6px;flex-wrap:wrap;border-top:1px solid #f1f3f4;">
            ${["👍", "😊", "😂", "❤️", "🙏", "🔥", "👏", "😅", "🎉", "👌", "😢", "😮"]
              .map((em) => `<button type="button" class="mgm-emoji-pick" style="font-size:18px;padding:4px 6px;border-radius:6px;">${em}</button>`)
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
      state.view = "inbox";
      renderMainCard(true);
    });

    mainCard.querySelector("#mgm-thread-archive").addEventListener("click", () => {
      state.archivedIds.add(conv.id);
      saveSet("mgm_archived", state.archivedIds);
      state.view = "inbox";
      renderMainCard(true);
      updateSidebarBadges();
    });

    mainCard.querySelector("#mgm-thread-delete").addEventListener("click", () => {
      state.archivedIds.add(conv.id);
      saveSet("mgm_archived", state.archivedIds);
      state.view = "inbox";
      renderMainCard(true);
      updateSidebarBadges();
    });

    mainCard.querySelector("#mgm-thread-unread").addEventListener("click", () => {
      state.readOverrides[conv.id] = { unread: true, snippet: conv.snippet || "" };
      saveReadOverrides();
      state.view = "inbox";
      renderMainCard(true);
      updateSidebarBadges();
    });

    mainCard.querySelector("#mgm-thread-snooze").addEventListener("click", () => {
      state.snoozedIds.add(conv.id);
      saveSet("mgm_snoozed", state.snoozedIds);
      state.view = "inbox";
      renderMainCard(true);
    });

    mainCard.querySelector("#mgm-prev-thread").addEventListener("click", () => {
      if (currentIdx > 0) openThreadView(filtered[currentIdx - 1].id);
    });

    mainCard.querySelector("#mgm-next-thread").addEventListener("click", () => {
      if (currentIdx >= 0 && currentIdx < filtered.length - 1) {
        openThreadView(filtered[currentIdx + 1].id);
      }
    });

    mainCard.querySelector("#mgm-summarize-btn").addEventListener("click", () => {
      state.threadSummaryOpen = !state.threadSummaryOpen;
      const box = mainCard.querySelector("#mgm-summary-box");
      if (box) {
        box.style.display = state.threadSummaryOpen ? "block" : "none";
        if (state.threadSummaryOpen) {
          box.innerHTML = `<strong>${escapeHtml(t("geminiThreadLabel"))}:</strong> ${escapeHtml(buildLocalThreadSummary())}`;
        }
      }
    });

    mainCard.querySelector("#mgm-load-older-btn").addEventListener("click", () => {
      callbacks.onLoadOlder();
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

    const textarea = mainCard.querySelector("#mgm-reply-textarea");
    const doSend = async () => {
      const val = textarea.value.trim();
      if (!val) return;
      textarea.value = "";
      delete state.drafts[conv.id];
      saveDrafts();
      updateSidebarBadges();
      const ok = await callbacks.onSendMessage(val);
      if (ok) {
        showToast(t("sentToast"));
        setTimeout(() => {
          const scroller = rootEl && rootEl.querySelector("#mgm-thread-scroll");
          if (scroller) scroller.scrollTop = scroller.scrollHeight;
        }, 250);
      }
    };

    textarea.addEventListener("input", () => {
      state.drafts[conv.id] = textarea.value;
      saveDrafts();
      updateSidebarBadges();
    });

    textarea.addEventListener("keydown", (e) => {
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

    const triggerPick = () => {
      const picker = rootEl.querySelector("#mgm-file-picker");
      if (picker) picker.click();
    };
    mainCard.querySelector("#mgm-reply-attach").addEventListener("click", triggerPick);
    mainCard.querySelector("#mgm-reply-photo").addEventListener("click", triggerPick);

    const emojiBar = mainCard.querySelector("#mgm-emoji-bar");
    mainCard.querySelector("#mgm-reply-emoji").addEventListener("click", () => {
      emojiBar.style.display = emojiBar.style.display === "none" ? "flex" : "none";
    });
    emojiBar.querySelectorAll(".mgm-emoji-pick").forEach((btn) => {
      btn.addEventListener("click", () => {
        textarea.value += btn.textContent;
        textarea.focus();
      });
    });

    mainCard.querySelector("#mgm-reply-discard").addEventListener("click", () => {
      textarea.value = "";
      delete state.drafts[conv.id];
      saveDrafts();
      updateSidebarBadges();
      state.replyOpen = false;
      mainCard.querySelector("#mgm-reply-box").style.display = "none";
      mainCard.querySelector("#mgm-thread-actions").style.display = "flex";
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

    const sig = JSON.stringify([
      conv.id,
      conv.name,
      msgs.map((m) => [m.id, m.text, m.attachments.length, m.timeLabel]),
      state.settings.stealthAvatar,
      state.settings.stealthMedia,
      state.settings.lang,
      Array.from(state.collapsedCardKeys)
    ]);

    if (!force && sig === state.lastThreadSig) return;
    const wasNearBottom =
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
    const isFirstRender = !state.lastThreadSig;
    state.lastThreadSig = sig;

    if (msgs.length === 0) {
      container.innerHTML = `<div class="mgm-empty-state">${escapeHtml(t("loadingThread"))}</div>`;
      return;
    }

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
              ? `<p class="mgm-msg-paragraph">${escapeHtml(item.text)}</p>`
              : "";
            const attHtml = renderAttachments(item.attachments);
            return `${quoteHtml}${textHtml}${attHtml}`;
          })
          .join("");

        return `
          <article class="mgm-msg-card ${isCollapsed ? "collapsed" : ""}" data-card-key="${escapeHtml(card.key)}">
            <div class="mgm-msg-head" data-toggle-card="${escapeHtml(card.key)}">
              <div class="mgm-msg-avatar" style="background:${avatarBg}">
                ${showPhoto ? `<img src="${escapeHtml(card.senderAvatar)}" alt="" />` : escapeHtml(initial)}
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
                <button class="mgm-icon-btn sm" title="Star">${ICONS.starOutline}</button>
                <button class="mgm-icon-btn sm" data-focus-reply="1" title="${escapeHtml(t("reply"))}">${ICONS.reply}</button>
                <button class="mgm-icon-btn sm" title="More">${ICONS.moreVert}</button>
              </div>
            </div>
            ${isCollapsed ? "" : `<div class="mgm-msg-body">${bodyHtml}</div>`}
          </article>
        `;
      })
      .join("");

    container.querySelectorAll("[data-toggle-card]").forEach((head) => {
      head.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        const key = head.getAttribute("data-toggle-card");
        if (state.collapsedCardKeys.has(key)) state.collapsedCardKeys.delete(key);
        else state.collapsedCardKeys.add(key);
        renderThreadMessages(true);
      });
    });

    container.querySelectorAll("[data-focus-reply]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.replyOpen = true;
        const rb = rootEl.querySelector("#mgm-reply-box");
        const act = rootEl.querySelector("#mgm-thread-actions");
        if (rb) rb.style.display = "block";
        if (act) act.style.display = "none";
        const ta = rootEl.querySelector("#mgm-reply-textarea");
        if (ta) {
          ta.focus();
          ta.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    });

    container.querySelectorAll("[data-preview-src]").forEach((el) => {
      el.addEventListener("click", () => {
        openLightbox(
          el.getAttribute("data-preview-type"),
          el.getAttribute("data-preview-src")
        );
      });
    });

    if (isFirstRender || wasNearBottom) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }

  function renderAttachments(attachments) {
    if (!attachments || attachments.length === 0) return "";

    if (!state.settings.stealthMedia) {
      return `<div class="mgm-attachments">${attachments
        .map((att) => {
          if (att.type === "image") {
            return `<img class="mgm-inline-media" src="${escapeHtml(att.src)}" alt="" data-preview-type="image" data-preview-src="${escapeHtml(att.src)}" />`;
          }
          if (att.type === "video" && att.src) {
            return `<video class="mgm-inline-media" src="${escapeHtml(att.src)}" controls></video>`;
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

    if (att.type === "file" && att.href) {
      return `
        <a class="mgm-attachment-chip" href="${escapeHtml(att.href)}" target="_blank" rel="noopener" style="text-decoration:none;">
          ${badge}
          <span class="mgm-attachment-info">
            <span class="mgm-attachment-name">${escapeHtml(att.name)}</span>
            <span class="mgm-attachment-sub">${escapeHtml(t("fileAttachment"))}</span>
          </span>
        </a>
      `;
    }

    return `
      <div class="mgm-attachment-chip" data-preview-type="${escapeHtml(att.type)}" data-preview-src="${escapeHtml(att.src || "")}">
        ${badge}
        <span class="mgm-attachment-info">
          <span class="mgm-attachment-name">${escapeHtml(att.name)}</span>
          <span class="mgm-attachment-sub">${escapeHtml(t("attachmentClick"))}</span>
        </span>
      </div>
    `;
  }

  function openLightbox(type, src) {
    if (!rootEl || !src) return;
    const host = rootEl.querySelector("#mgm-lightbox-host");
    if (!host) return;
    const mediaHtml =
      type === "video"
        ? `<video src="${escapeHtml(src)}" controls autoplay></video>`
        : type === "audio"
        ? `<audio src="${escapeHtml(src)}" controls autoplay></audio>`
        : `<img src="${escapeHtml(src)}" alt="Preview" />`;

    host.innerHTML = `
      <div class="mgm-lightbox" id="mgm-lightbox">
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

  /* ======================== SIDE DRAWER (QUICK SETTINGS / GEMINI) ======================== */
  function renderSideDrawer() {
    if (!rootEl) return;
    const drawer = rootEl.querySelector("#mgm-settings-drawer");
    if (!drawer) return;

    if (!state.drawerMode) {
      drawer.style.display = "none";
      drawer.innerHTML = "";
      return;
    }

    drawer.style.display = "flex";

    if (state.drawerMode === "gemini") {
      const topUnread = state.conversations.filter((c) => isConvUnread(c)).slice(0, 3);
      const listHtml =
        topUnread.length > 0
          ? topUnread
              .map(
                (c) =>
                  `<div class="mgm-gemini-card"><strong>${escapeHtml(c.name)}</strong><br/>${escapeHtml(c.snippet)}</div>`
              )
              .join("")
          : `<div class="mgm-gemini-card">${escapeHtml(buildLocalThreadSummary())}</div>`;

      drawer.innerHTML = `
        <div class="mgm-settings-header">
          <span style="display:inline-flex;align-items:center;gap:8px;">${ICONS.geminiSpark} ${escapeHtml(t("geminiTitle"))}</span>
          <button class="mgm-icon-btn sm" id="mgm-close-drawer">${ICONS.close}</button>
        </div>
        <div class="mgm-settings-body">
          <div style="font-size:13px;color:#5f6368;">${escapeHtml(t("geminiIntro"))}</div>
          ${listHtml}
        </div>
      `;
      drawer.querySelector("#mgm-close-drawer").addEventListener("click", () => {
        state.drawerMode = null;
        renderSideDrawer();
      });
      return;
    }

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
          <span>${escapeHtml(t("settingLeftRail"))}</span>
          <input type="checkbox" id="mgm-set-rail" ${state.settings.showLeftRail ? "checked" : ""} />
        </label>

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
      state.drawerMode = null;
      renderSideDrawer();
    });

    drawer.querySelector("#mgm-btn-switch-messenger").addEventListener("click", () => {
      callbacks.onToggleExtension();
    });

    const patch = (partial) => {
      state.settings = { ...state.settings, ...partial };
      callbacks.onUpdateSettings(partial);
      renderShell();
      bindShellEvents();
    };

    drawer.querySelector("#mgm-set-theme").addEventListener("change", (e) => patch({ theme: e.target.value }));
    drawer.querySelector("#mgm-set-lang").addEventListener("change", (e) => patch({ lang: e.target.value }));
    drawer.querySelector("#mgm-set-rail").addEventListener("change", (e) => patch({ showLeftRail: e.target.checked }));
    drawer.querySelector("#mgm-set-avatar").addEventListener("change", (e) => patch({ stealthAvatar: e.target.checked }));
    drawer.querySelector("#mgm-set-media").addEventListener("change", (e) => patch({ stealthMedia: e.target.checked }));
    drawer.querySelector("#mgm-set-enter").addEventListener("change", (e) => patch({ enterToSend: e.target.checked }));
    drawer.querySelector("#mgm-set-subjects").addEventListener("change", (e) => patch({ workSubjects: e.target.checked }));
    drawer.querySelector("#mgm-set-email").addEventListener("change", (e) => {
      const val = e.target.value.trim() || "user.workspace@gmail.com";
      patch({ myEmail: val });
    });
  }

  /* ======================== COMPOSE MODAL ======================== */
  function renderComposeModal() {
    if (!rootEl) return;
    const host = rootEl.querySelector("#mgm-compose-host");
    if (!host) return;

    if (!state.composeOpen) {
      host.innerHTML = "";
      return;
    }

    const options = state.conversations
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} &lt;${escapeHtml(
            I18N.nameToEmail(c.name)
          )}&gt;</option>`
      )
      .join("");

    host.innerHTML = `
      <div class="mgm-compose-modal ${state.composeMinimized ? "minimized" : ""}" id="mgm-compose-modal">
        <div class="mgm-compose-modal-head" id="mgm-compose-head">
          <span>${escapeHtml(t("newMessage"))}</span>
          <div style="display:flex;gap:2px;">
            <button class="mgm-icon-btn sm" id="mgm-compose-min" title="Minimize">${ICONS.minimize}</button>
            <button class="mgm-icon-btn sm" id="mgm-compose-close" title="Close">${ICONS.close}</button>
          </div>
        </div>
        <div class="mgm-compose-modal-body">
          <div class="mgm-compose-field">
            <select id="mgm-compose-to">
              <option value="">— ${escapeHtml(t("recipients"))} —</option>
              ${options}
            </select>
          </div>
          <div class="mgm-compose-field">
            <input type="text" id="mgm-compose-subject" placeholder="${escapeHtml(t("subject"))}" />
          </div>
          <textarea class="mgm-compose-textarea" id="mgm-compose-body" placeholder="${escapeHtml(t("replyPlaceholder"))}"></textarea>
          <div class="mgm-reply-footer">
            <div class="mgm-reply-footer-left">
              <div class="mgm-send-split">
                <button class="mgm-send-main" id="mgm-compose-send">${escapeHtml(t("send"))}</button>
                <button class="mgm-send-caret">${ICONS.arrowDropDown}</button>
              </div>
              <button class="mgm-icon-btn sm" title="Formatting">${ICONS.textFormat}</button>
              <button class="mgm-icon-btn sm" title="${escapeHtml(t("tooltipAttach"))}">${ICONS.attach}</button>
              <button class="mgm-icon-btn sm" title="Drive">${ICONS.drive}</button>
            </div>
            <button class="mgm-icon-btn sm" id="mgm-compose-discard" title="${escapeHtml(t("tooltipDiscard"))}">${ICONS.trash}</button>
          </div>
        </div>
      </div>
    `;

    host.querySelector("#mgm-compose-min").addEventListener("click", (e) => {
      e.stopPropagation();
      state.composeMinimized = !state.composeMinimized;
      host.querySelector("#mgm-compose-modal").classList.toggle("minimized", state.composeMinimized);
    });

    host.querySelector("#mgm-compose-head").addEventListener("click", () => {
      if (state.composeMinimized) {
        state.composeMinimized = false;
        host.querySelector("#mgm-compose-modal").classList.remove("minimized");
      }
    });

    const closeCompose = () => {
      state.composeOpen = false;
      host.innerHTML = "";
    };

    host.querySelector("#mgm-compose-close").addEventListener("click", (e) => {
      e.stopPropagation();
      closeCompose();
    });
    host.querySelector("#mgm-compose-discard").addEventListener("click", closeCompose);

    host.querySelector("#mgm-compose-send").addEventListener("click", async () => {
      const targetId = host.querySelector("#mgm-compose-to").value;
      const bodyText = host.querySelector("#mgm-compose-body").value.trim();
      if (!targetId) {
        showToast(t("pickContactFirst"));
        return;
      }
      if (!bodyText) return;
      callbacks.onOpenConversation(targetId);
      state.activeThreadId = targetId;
      setTimeout(async () => {
        const ok = await callbacks.onSendMessage(bodyText);
        if (ok) showToast(t("sentToast"));
      }, 450);
      closeCompose();
    });
  }

  /* ======================== DATA SYNC ENTRYPOINT ======================== */
  function updateData(conversations, thread) {
    state.conversations = conversations || [];
    state.thread = thread || { id: null, name: "", avatar: "", messages: [] };
    if (!state.activeThreadId && state.thread.id) {
      state.activeThreadId = state.thread.id;
    }

    if (!rootEl) return;
    updateSidebarBadges();

    if (state.view === "inbox") {
      renderInboxRows(false);
    } else {
      renderThreadMessages(false);
    }
  }

  function applySettings(newSettings) {
    state.settings = { ...state.settings, ...newSettings };
    if (rootEl) {
      renderShell();
      bindShellEvents();
    }
  }

  return {
    mount,
    unmount,
    updateData,
    applySettings,
    getUnreadCount
  };
})();
