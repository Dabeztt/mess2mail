/* ============================================================================
   Mess2Mail - Messenger DOM Bridge & Live Sync Engine
   Reads conversations & messages from live Messenger DOM (messenger.com &
   facebook.com/messages, EN & VI, regular & E2EE) and bridges send/upload/nav.
   ============================================================================ */

window.MGM_BRIDGE = (() => {
  const ROOT_ID = "mgm-root";
  const MAX_CACHED_CONVERSATIONS = 300;
  let cachedConversations = [];

  const TIME_REGEX =
    /^(?:\d+\s?(?:s|m|h|d|w|y|sec|min|hr|phút|giờ|ngày|tuần|năm)|just now|vừa xong|yesterday|hôm qua|today|hôm nay|mon|tue|wed|thu|fri|sat|sun|t[2-7]|cn|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2}|\d{1,2}\s+thg\s+\d{1,2}|\d{1,2}:\d{2}(?:\s?[ap]m)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)$/i;

  const DATE_DIVIDER_REGEX =
    /^(?:(?:today|yesterday|hôm nay|hôm qua|mon|tue|wed|thu|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|thứ\s?[2-7]|chủ nhật|t[2-7]|cn)\b|\d{1,2}:\d{2}|\d{1,2}\s+thg\s+\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2})/i;

  const IGNORE_LABELS_REGEX =
    /^(?:you sent|bạn đã gửi|sent|delivered|seen|đã gửi|đã nhận|đã xem|edited|đã chỉnh sửa|reply|trả lời|react|bày tỏ cảm xúc|more|xem thêm|enter|active now|đang hoạt động|messenger|end-to-end encrypted|được mã hóa đầu cuối|forward|chuyển tiếp|remove|gỡ|unsend|thu hồi|pin|ghim|copy|sao chép)$/i;

  const OUTGOING_MARKER_REGEX =
    /\b(?:you sent|you replied|you unsent|you forwarded|sent by you|bạn đã gửi|bạn đã trả lời|bạn đã thu hồi|bạn đã chuyển tiếp|do bạn gửi)\b/i;

  const SR_META_VI_REGEX =
    /^(?:nhập,?\s*)?(?:tin nhắn|tin nhắn thoại|ảnh|hình ảnh|video|sticker|nhãn dán|tệp|file|âm thanh|liên kết|cuộc gọi|nội dung)\s+do\s+(.+?)\s+gửi(?:\s+lúc\s+(.+?))?(?::(?:\s+[\s\S]*)?|\s*)$/i;

  const SR_META_EN_REGEX =
    /^(?:enter,?\s*)?(?:message|voice message|photo|image|video|sticker|file|audio|link|call|attachment)\s+sent by\s+(.+?)(?:\s+at\s+(.+?))?(?::(?:\s+[\s\S]*)?|\s*)$/i;

  const SR_SELF_SENDER_REGEX = /^(?:bạn|you|me|tôi)$/i;

  const NON_THREAD_IDS = new Set([
    "new",
    "requests",
    "filtered",
    "archived",
    "marketplace",
    "active",
    "communities",
    "inbox",
    "settings",
    "e2ee"
  ]);

  const NAV_LINK_LABEL_REGEX =
    /^(?:chats|đoạn chat|tin nhắn|messages|marketplace|message requests|tin nhắn đang chờ|archive|kho lưu trữ|archived chats|đoạn chat đã lưu trữ|communities|cộng đồng|people|mọi người|stories|tin|new message|tin nhắn mới|tạo đoạn chat mới)(?:\s*[-\u2013\u2014·:,•(]|\s*$)/i;

  const SIDEBAR_GRID_LABEL_REGEX =
    /^(?:chats|đoạn chat|chat list|danh sách đoạn chat|threads)$/i;

  const MSG_GRID_LABEL_REGEX =
    /(?:messages?|tin nhắn|conversation|cuộc trò chuyện|đoạn chat với|chat with)/i;

  const BLOCKING_DIALOG_REGEX =
    /(?:enter.*pin|nhập.*mã pin|mã pin|restore.*chat|khôi phục.*(?:đoạn chat|lịch sử|tin nhắn)|secure storage|bộ nhớ an toàn|one-time code|mã dùng một lần|verify.*identity|xác minh)/i;

  const EMPTY_THREAD_HINT_REGEX =
    /(?:you're connected on messenger|các bạn đã kết nối trên messenger|you're friends on facebook|các bạn là bạn bè trên facebook|start a conversation|bắt đầu cuộc trò chuyện|say hi|gửi lời chào)/i;

  function isOutsideOverlay(el) {
    if (!el) return false;
    const elem = el.nodeType === Node.ELEMENT_NODE ? el : el.parentElement;
    return Boolean(elem && !elem.closest(`#${ROOT_ID}`));
  }

  function parseScreenReaderMeta(txt) {
    if (!txt) return null;
    let m = txt.match(SR_META_VI_REGEX);
    if (!m) m = txt.match(SR_META_EN_REGEX);
    if (!m) return null;
    const rawSender = (m[1] || "").trim();
    const rawTime = (m[2] || "").trim();
    const isSelf = SR_SELF_SENDER_REGEX.test(rawSender);
    return {
      sender: isSelf ? "" : rawSender,
      time: rawTime,
      isMine: isSelf
    };
  }

  function isVisuallyHidden(el, stopAt) {
    let cur = el;
    let steps = 0;
    while (cur && cur !== stopAt && steps < 4) {
      if (cur.nodeType === Node.ELEMENT_NODE) {
        try {
          const st = window.getComputedStyle(cur);
          if (
            st.display === "none" ||
            st.visibility === "hidden" ||
            st.opacity === "0" ||
            parseFloat(st.fontSize) === 0 ||
            st.clip === "rect(0px, 0px, 0px, 0px)" ||
            (st.clipPath && st.clipPath.includes("inset(50%")) ||
            (st.overflow === "hidden" &&
              parseFloat(st.width) <= 2 &&
              parseFloat(st.height) <= 2)
          ) {
            return true;
          }
        } catch {
          // ignore
        }
      }
      cur = cur.parentElement;
      steps++;
    }
    return false;
  }

  function isElementVisible(el, minSize = 1) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (el.closest('[aria-hidden="true"], [hidden]')) return false;
    try {
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width >= minSize && rect.height >= minSize;
    } catch {
      return false;
    }
  }

  function extractThreadId(hrefOrPath) {
    if (!hrefOrPath) return null;
    const m = String(hrefOrPath).match(/\/(?:e2ee\/)?t\/([^/?#]+)/);
    if (!m) return null;
    const id = m[1].trim();
    if (!id || NON_THREAD_IDS.has(id.toLowerCase())) return null;
    return id;
  }

  function getCurrentThreadIdFromUrl() {
    return extractThreadId(window.location.pathname);
  }

  function extractTextWithEmoji(el) {
    if (!el) return "";
    let out = "";
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        out += node.nodeValue || "";
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName === "BR") {
          out += "\n";
        } else if (node.tagName === "IMG") {
          const alt = node.getAttribute("alt");
          if (alt) out += alt;
        } else {
          for (const child of node.childNodes) {
            walk(child);
          }
        }
      }
    };
    walk(el);
    return out.replace(/\u00A0/g, " ").trim();
  }

  function isElementUnreadBlueDot(el) {
    // Messenger unread dots are always empty leaf spans/divs - skip non-empty nodes with zero reflow
    if (el.childElementCount !== 0 || el.firstChild) return false;
    try {
      const rect = el.getBoundingClientRect();
      if (rect.width < 5 || rect.width > 16 || rect.height < 5 || rect.height > 16) {
        return false;
      }
      const style = window.getComputedStyle(el);
      const bg = style.backgroundColor || "";
      const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return false;
      const r = Number(m[1]);
      const g = Number(m[2]);
      const b = Number(m[3]);
      // Messenger blue dot (#0084ff / #0866ff / #0064e0)
      return b >= 180 && b > r + 50 && g < 180;
    } catch {
      return false;
    }
  }

  function isSidebarContainer(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    const aria = (el.getAttribute("aria-label") || "").trim();
    if (aria && SIDEBAR_GRID_LABEL_REGEX.test(aria)) return true;
    // A message grid with explicit conversation/message label is NOT a sidebar
    if (aria && MSG_GRID_LABEL_REGEX.test(aria)) return false;
    // If it contains a composer, it's not strictly a sidebar list
    if (el.querySelector('[role="textbox"][contenteditable="true"]')) return false;
    const links = el.querySelectorAll('a[href*="/t/"]');
    if (links.length < 2) return false;
    const ids = new Set();
    for (const a of links) {
      const id = extractThreadId(a.getAttribute("href"));
      if (id) ids.add(id);
      if (ids.size >= 2) return true;
    }
    return false;
  }

  function extractAnchorParts(a) {
    const rawParts = [];
    const spans = a.querySelectorAll('span[dir="auto"], span');
    for (const sp of spans) {
      if (sp.children.length > 0 && !sp.querySelector("img")) continue;
      const txt = extractTextWithEmoji(sp);
      if (!txt) continue;
      if (txt === "·" || txt === "•" || txt === "-" || txt === "\u2014") continue;
      if (/^(?:active now|đang hoạt động|active \d+|unread|chưa đọc|tin nhắn chưa đọc|unread message|đã gửi|đã nhận|đã xem|sent|delivered|seen)$/i.test(txt)) continue;
      if (rawParts.length && rawParts[rawParts.length - 1] === txt) continue;
      rawParts.push(txt);
    }

    const cleanParts = [];
    for (const p of rawParts) {
      if (!cleanParts.includes(p)) cleanParts.push(p);
    }

    let avatar = "";
    const imgs = a.querySelectorAll("img");
    for (const img of imgs) {
      let w = img.width || img.naturalWidth || 0;
      if (!w) {
        w = img.getBoundingClientRect().width || 0;
      }
      if (w >= 24 && img.src) {
        avatar = img.src;
        break;
      }
    }

    return { cleanParts, avatar };
  }

  function inspectConversationAnchor(a, threadPane) {
    if (!isOutsideOverlay(a)) return null;
    if (a.closest('[aria-hidden="true"], [hidden]')) return null;
    // Never treat Facebook top navigation bar links as conversations
    if (a.closest('[role="banner"]')) return null;

    const href = a.getAttribute("href") || "";
    const id = extractThreadId(href);
    if (!id) return null;

    // Skip links inside the active thread pane (unless threadPane wraps the sidebar too)
    if (threadPane && threadPane.contains(a)) {
      const gridOrNav = a.closest('[role="grid"], [role="list"], [role="navigation"]');
      if (!gridOrNav || !isSidebarContainer(gridOrNav)) {
        return null;
      }
    }

    const ariaLabel = (a.getAttribute("aria-label") || "").trim();
    const { cleanParts, avatar } = extractAnchorParts(a);
    const nonNumericParts = cleanParts.filter(
      (p) => !/^\d+\+?$/.test(p) && !NAV_LINK_LABEL_REGEX.test(p)
    );
    const inListRow = Boolean(
      a.closest('[role="row"], [role="gridcell"], [role="listitem"]')
    );

    // Exclude left-rail navigation tab buttons such as
    // "Đoạn chat - 6 tin nhắn chưa đọc" or "Chats - 6 unread messages"
    if (NAV_LINK_LABEL_REGEX.test(ariaLabel)) {
      if (!inListRow && !avatar) return null;
      if (nonNumericParts.length === 0 && !avatar) return null;
    }

    // Exclude pure icon/badge nav links that have neither text name nor avatar
    if (nonNumericParts.length === 0 && !avatar) {
      return null;
    }

    // Exclude tiny icon buttons in a left navigation rail outside the chat grid
    if (!inListRow && !avatar) {
      try {
        const rect = a.getBoundingClientRect();
        if (rect.width > 0 && rect.width < 100 && rect.height > 0 && rect.height < 72) {
          return null;
        }
      } catch {
        // ignore
      }
    }

    return { a, id, href, ariaLabel, cleanParts, avatar };
  }

  function getConversationEntries(cachedMain) {
    const threadPane = cachedMain !== undefined ? cachedMain : findMainElement();
    const anchors = document.querySelectorAll('a[href*="/t/"]');
    const entries = [];
    for (let i = 0; i < anchors.length; i++) {
      const entry = inspectConversationAnchor(anchors[i], threadPane);
      if (entry) entries.push(entry);
    }
    return entries;
  }

  function getConversations(cachedMain) {
    const entries = getConversationEntries(cachedMain);
    const scroller = findSidebarScroller(entries);
    const curScrollTop = scroller ? Math.round(scroller.scrollTop) : 0;

    const seen = new Set();
    const liveList = [];
    const currentUrlId = getCurrentThreadIdFromUrl();

    for (const entry of entries) {
      const { a, id, href, ariaLabel, cleanParts, avatar } = entry;
      if (!id || seen.has(id)) continue;

      seen.add(id);

      const safeAria = NAV_LINK_LABEL_REGEX.test(ariaLabel) ? "" : ariaLabel;
      const name = cleanParts[0] || safeAria || `User ${id.slice(-4)}`;
      let time = "";
      let snippet = "";

      for (let i = 1; i < cleanParts.length; i++) {
        const part = cleanParts[i];
        // Handle combined "Snippet · 5m"
        if (part.includes("·")) {
          const split = part.split("·").map((s) => s.trim()).filter(Boolean);
          for (const piece of split) {
            if (!time && TIME_REGEX.test(piece)) {
              time = piece;
            } else if (!snippet) {
              snippet = piece;
            }
          }
          continue;
        }
        if (!time && TIME_REGEX.test(part)) {
          time = part;
        } else if (!snippet) {
          snippet = part;
        }
      }

      if (!time) {
        const abbr = a.querySelector("abbr, time");
        if (abbr) time = (abbr.textContent || "").trim();
      }

      // Detect unread state
      let unread = false;
      const rowContainer = a.closest('[role="row"], [role="listitem"]') || a;
      const ariaAll = [
        ariaLabel,
        rowContainer.getAttribute("aria-label") || ""
      ].join(" ");

      if (/\b(?:unread|chưa đọc|mark as read|đánh dấu là đã đọc)\b/i.test(ariaAll)) {
        unread = true;
      }

      if (!unread) {
        const unreadIndicator = rowContainer.querySelector(
          '[aria-label*="unread" i], [aria-label*="chưa đọc" i], [data-testid*="unread"]'
        );
        if (unreadIndicator) unread = true;
      }

      if (!unread) {
        const smallEls = rowContainer.querySelectorAll("span, div");
        const limit = Math.min(smallEls.length, 40);
        for (let i = 0; i < limit; i++) {
          if (isElementUnreadBlueDot(smallEls[i])) {
            unread = true;
            break;
          }
        }
      }

      if (!unread && snippet) {
        // Bold snippet strongly indicates unread in Messenger (match the actual snippet span, not name)
        const candidateSpans = a.querySelectorAll('span[dir="auto"]');
        for (let i = 0; i < candidateSpans.length; i++) {
          const sp = candidateSpans[i];
          const txt = extractTextWithEmoji(sp);
          if (txt && txt !== name && (txt === snippet || txt.includes(snippet))) {
            const fw = parseInt(window.getComputedStyle(sp).fontWeight, 10);
            if (fw >= 600) unread = true;
            break;
          }
        }
      }

      const active =
        a.getAttribute("aria-current") === "page" ||
        (currentUrlId && currentUrlId === id);

      liveList.push({
        id,
        href,
        name: name.slice(0, 60),
        snippet: snippet || "...",
        time: time || "",
        unread,
        active: Boolean(active),
        avatar,
        _sidebarScrollTop: curScrollTop
      });
    }

    // Merge live virtualized window into accumulating cache so scrolling down NEVER erases top chats
    if (liveList.length > 0) {
      if (curScrollTop <= 25 || cachedConversations.length === 0) {
        const liveIds = new Set(liveList.map((c) => c.id));
        const olderTail = cachedConversations
          .filter((c) => !liveIds.has(c.id))
          .map((c) => ({ ...c, active: Boolean(currentUrlId && currentUrlId === c.id) }));
        cachedConversations = [...liveList, ...olderTail].slice(0, MAX_CACHED_CONVERSATIONS);
      } else {
        const indexById = new Map();
        for (let i = 0; i < cachedConversations.length; i++) {
          const item = cachedConversations[i];
          item.active = Boolean(currentUrlId && currentUrlId === item.id);
          indexById.set(item.id, i);
        }
        for (const item of liveList) {
          if (indexById.has(item.id)) {
            const existingIdx = indexById.get(item.id);
            cachedConversations[existingIdx] = item;
          } else if (cachedConversations.length < MAX_CACHED_CONVERSATIONS) {
            indexById.set(item.id, cachedConversations.length);
            cachedConversations.push(item);
          }
        }
      }
    }

    return cachedConversations.map(({ _sidebarScrollTop, ...pub }) => pub);
  }

  function clearConversationCache() {
    cachedConversations = [];
  }

  function scoreMainCandidate(el) {
    let score = 0;
    const hasComposer = Boolean(
      el.querySelector('[role="textbox"][contenteditable="true"], div[contenteditable="true"]')
    );
    if (hasComposer) score += 100;

    const grids = Array.from(
      el.querySelectorAll(
        '[role="grid"], [role="feed"], [data-pagelet*="MessageList" i], [data-scope="messages_table"]'
      )
    );
    const hasMsgGrid = grids.some((g) => isOutsideOverlay(g) && !isSidebarContainer(g));
    if (hasMsgGrid) score += 80;

    // Prefer deeper (inner) [role="main"] over an outer page wrapper
    let depth = 0;
    let p = el.parentElement;
    while (p) {
      if (p.getAttribute && p.getAttribute("role") === "main") depth += 1;
      p = p.parentElement;
    }
    score += depth * 25;

    // Penalize an outer wrapper that also swallows the sidebar conversation list
    const hasSidebarInside = Array.from(
      el.querySelectorAll('[role="grid"], [role="navigation"]')
    ).some((n) => isOutsideOverlay(n) && isSidebarContainer(n));
    if (hasSidebarInside) score -= 90;

    return score;
  }

  function findContainerFromAnchorEl(anchorEl) {
    let cur = anchorEl;
    let best = anchorEl;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const hasSidebar = Array.from(
        cur.querySelectorAll('[role="grid"], [role="navigation"]')
      ).some((n) => isOutsideOverlay(n) && isSidebarContainer(n));
      if (hasSidebar) break;
      best = cur;
      if (
        cur.querySelector('[role="textbox"][contenteditable="true"]') &&
        cur.querySelector('[role="grid"], [role="row"], [data-scope="messages_table"], [role="feed"]')
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return best;
  }

  function findMainElement() {
    const allMains = Array.from(document.querySelectorAll('[role="main"]')).filter(
      (el) => isOutsideOverlay(el) && !el.closest('[aria-hidden="true"], [hidden]')
    );

    if (allMains.length > 0) {
      const visibleMains = allMains.filter((el) => isElementVisible(el, 80));
      const pool = visibleMains.length > 0 ? visibleMains : allMains;
      // Pre-compute scores once per candidate instead of re-scoring inside sort comparator
      let top = null;
      let topScore = -Infinity;
      for (const el of pool) {
        const sc = scoreMainCandidate(el);
        if (sc > topScore) {
          topScore = sc;
          top = el;
        }
      }
      if (top && topScore > 0) {
        return top;
      }
      // Even if score <= 0 (e.g. thread loading before composer mounts), check fallback grids first
      const directGrid = findDirectMessageGrid();
      if (directGrid) return findContainerFromAnchorEl(directGrid);
      return top || null;
    }

    // Fallback when Meta DOM does not wrap the active thread in [role="main"]
    const directGrid = findDirectMessageGrid();
    if (directGrid) return findContainerFromAnchorEl(directGrid);

    const composers = Array.from(
      document.querySelectorAll('[role="textbox"][contenteditable="true"]')
    ).filter((el) => isOutsideOverlay(el) && !el.closest('[aria-hidden="true"], [hidden]'));
    if (composers.length > 0) {
      composers.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
      return findContainerFromAnchorEl(composers[0]);
    }

    return null;
  }

  function findDirectMessageGrid() {
    const candidates = Array.from(
      document.querySelectorAll(
        '[data-pagelet*="MessageList" i], [data-scope="messages_table"], [role="grid"], [role="feed"]'
      )
    ).filter(
      (el) =>
        isOutsideOverlay(el) &&
        !el.closest('[aria-hidden="true"], [hidden]') &&
        !isSidebarContainer(el)
    );

    const labeled = candidates.find((el) => {
      const aria = (el.getAttribute("aria-label") || "").trim();
      return aria && MSG_GRID_LABEL_REGEX.test(aria);
    });
    if (labeled) return labeled;

    const scoped = candidates.find(
      (el) =>
        el.matches('[data-pagelet*="MessageList" i], [data-scope="messages_table"]')
    );
    if (scoped) return scoped;

    return candidates.find((el) => isElementVisible(el, 120)) || candidates[0] || null;
  }

  function extractRowsFromContainer(container) {
    if (!container) return [];
    const notInSidebar = (el) => {
      const navOrGrid = el.closest('[role="grid"], [role="navigation"]');
      return !navOrGrid || navOrGrid === container || !isSidebarContainer(navOrGrid);
    };

    const validRow = (r) =>
      isOutsideOverlay(r) &&
      !r.closest('[aria-hidden="true"], [hidden]') &&
      !r.querySelector('[contenteditable="true"]') &&
      notInSidebar(r);

    // 1. Standard Messenger virtualized grid rows (prefer leaf rows so wrappers don't duplicate/mask)
    const rawRows = Array.from(container.querySelectorAll('[role="row"]')).filter(validRow);
    if (rawRows.length > 0) {
      const leafRows = rawRows.filter((r) => !r.querySelector('[role="row"]'));
      return leafRows.length > 0 ? leafRows : rawRows;
    }

    // 2. Messenger / Facebook Messages feed articles
    const articles = Array.from(container.querySelectorAll('[role="article"]')).filter(validRow);
    if (articles.length > 0) return articles;

    // 3. List items fallback
    const listItems = Array.from(container.querySelectorAll('[role="listitem"]')).filter(validRow);
    if (listItems.length > 0) return listItems;

    // 4. data-scope="messages_table" direct children fallback
    const table = container.matches('[data-scope="messages_table"]')
      ? container
      : container.querySelector('[data-scope="messages_table"]');
    if (table) {
      const children = Array.from(table.children).filter(validRow);
      if (children.length > 0) return children;
    }

    return [];
  }

  function findMessageContainerAndRows(main) {
    const candidates = [];
    const pushUnique = (el) => {
      if (
        el &&
        isOutsideOverlay(el) &&
        !el.closest('[aria-hidden="true"], [hidden]') &&
        !candidates.includes(el)
      ) {
        candidates.push(el);
      }
    };

    if (main) {
      const grids = Array.from(main.querySelectorAll('[role="grid"]')).filter(
        (g) => isOutsideOverlay(g) && !isSidebarContainer(g)
      );
      for (const g of grids) {
        const aria = (g.getAttribute("aria-label") || "").trim();
        if (aria && MSG_GRID_LABEL_REGEX.test(aria)) pushUnique(g);
      }
      for (const el of main.querySelectorAll(
        '[data-pagelet*="MessageList" i], [data-scope="messages_table"]'
      )) {
        if (!isSidebarContainer(el)) pushUnique(el);
      }
      for (const g of grids) pushUnique(g);
      for (const el of main.querySelectorAll('[role="feed"]')) {
        if (!isSidebarContainer(el)) pushUnique(el);
      }
      for (const el of main.querySelectorAll('[role="log"]')) {
        if (!isSidebarContainer(el)) pushUnique(el);
      }
      pushUnique(main);
    }

    for (const candidate of candidates) {
      const rows = extractRowsFromContainer(candidate);
      if (rows.length > 0) {
        return { msgGrid: candidate, rows };
      }
    }

    // Document-level fallback ONLY when [role="main"] yielded 0 rows
    const directGrid = findDirectMessageGrid();
    if (directGrid && !candidates.includes(directGrid)) {
      const rows = extractRowsFromContainer(directGrid);
      if (rows.length > 0) {
        return { msgGrid: directGrid, rows };
      }
      return { msgGrid: directGrid, rows: [] };
    }

    return { msgGrid: candidates[0] || main || null, rows: [] };
  }

  function hasBlockingMessengerDialog(main) {
    const dialogs = Array.from(
      document.querySelectorAll('[role="dialog"], [role="alertdialog"]')
    ).filter((d) => isOutsideOverlay(d) && isElementVisible(d, 80));

    for (const dialog of dialogs) {
      if (
        dialog.querySelector(
          'input[type="password"], input[inputmode="numeric"], input[autocomplete="one-time-code"]'
        )
      ) {
        return true;
      }
      const txt = (dialog.textContent || "").slice(0, 600);
      if (BLOCKING_DIALOG_REGEX.test(txt)) {
        return true;
      }
    }

    if (main) {
      const pinInput = main.querySelector(
        'input[type="password"], input[inputmode="numeric"], input[autocomplete="one-time-code"]'
      );
      if (pinInput && isOutsideOverlay(pinInput) && isElementVisible(pinInput, 10)) {
        return true;
      }
    }

    return false;
  }

  function detectThreadStatus(main, rows, messages) {
    if (messages.length > 0) return "ready";
    if (hasBlockingMessengerDialog(main)) return "blocked_dialog";

    const composer = findComposer(main);
    if (main && composer) {
      const mainText = (main.textContent || "").slice(0, 1200);
      if (rows.length <= 3 && EMPTY_THREAD_HINT_REGEX.test(mainText)) {
        return "empty_thread";
      }
    }

    if (!getCurrentThreadIdFromUrl() && !composer) {
      return "no_selection";
    }

    return "loading";
  }

  function getActiveThread(conversations = [], cachedMain) {
    const main = cachedMain !== undefined ? cachedMain : findMainElement();
    const urlId = getCurrentThreadIdFromUrl();
    const activeConv =
      conversations.find((c) => c.id === urlId) ||
      conversations.find((c) => c.active) ||
      null;

    const { msgGrid, rows } = findMessageContainerAndRows(main);

    if (!main && rows.length === 0) {
      return {
        id: urlId || (activeConv && activeConv.id) || null,
        name: (activeConv && activeConv.name) || "",
        avatar: (activeConv && activeConv.avatar) || "",
        messages: [],
        status: detectThreadStatus(null, [], [])
      };
    }

    // Thread display name from active conversation or header
    let threadName = (activeConv && activeConv.name) || "";
    if (!threadName && main) {
      const headings = Array.from(main.querySelectorAll("h1, h2, h3")).filter(isOutsideOverlay);
      for (const h of headings) {
        const txt = extractTextWithEmoji(h);
        if (txt && !NAV_LINK_LABEL_REGEX.test(txt)) {
          threadName = txt;
          break;
        }
      }
    }

    const layoutRef = main || msgGrid || document.body;
    const mainRect = layoutRef.getBoundingClientRect();
    const mainCenter = mainRect.left + mainRect.width / 2;

    const messages = [];
    let currentTimeDivider = "";

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];

      // Check for images/videos/audio/files first
      const attachments = [];
      const imgs = row.querySelectorAll("img");
      let rowSenderAvatar = "";
      let rowSenderFromAlt = "";

      const seenImgSrcs = new Set();
      let standaloneEmoji = "";

      for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i];
        let w = img.width || img.naturalWidth || 0;
        let h = img.height || img.naturalHeight || 0;
        let rect = null;
        if (!w || !h) {
          rect = img.getBoundingClientRect();
          w = rect.width || w;
          h = rect.height || h;
        }
        const alt = (img.getAttribute("alt") || "").trim();
        const isPureEmojiAlt = Boolean(alt && /^[\p{Emoji}\uFE0F\u200D\s]+$/u.test(alt));

        // Tiny emoji inside text (<= 24px)
        if (w > 0 && w <= 24 && h <= 24) continue;

        // Large standalone emoji (25px - 44px with pure emoji alt) - never treat as avatar
        if (isPureEmojiAlt && w <= 44 && h <= 44) {
          standaloneEmoji += alt;
          continue;
        }

        // Small sender avatar (24px - 38px) positioned near left side
        if (w >= 24 && w <= 38 && h >= 24 && h <= 38) {
          if (!rect) rect = img.getBoundingClientRect();
          if (rect.left < mainRect.left + 90) {
            rowSenderAvatar = img.src;
            if (alt && alt.length > 1 && alt.length < 50 && !isPureEmojiAlt) {
              rowSenderFromAlt = alt;
            }
          }
          continue;
        }

        // Actual photo / sticker / GIF attachment
        if (img.src && !seenImgSrcs.has(img.src) && (w >= 44 || h >= 44 || img.naturalWidth >= 60)) {
          seenImgSrcs.add(img.src);
          attachments.push({
            type: "image",
            src: img.src,
            name: `IMG_${1000 + idx}_${attachments.length + 1}.jpg`,
            alt: alt || "Image"
          });
        }
      }

      // Detect CSS background-image stickers rendered on [role="img"] without <img>
      const roleImgs = row.querySelectorAll('[role="img"]');
      for (let i = 0; i < roleImgs.length; i++) {
        const el = roleImgs[i];
        if (el.tagName === "IMG" || el.querySelector("img")) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 44 && rect.height < 44) continue;
        const bg = window.getComputedStyle(el).backgroundImage || "";
        const m = bg.match(/url\(["']?([^"')]+)["']?\)/);
        if (m && m[1] && /^(?:https?:|data:|blob:)/i.test(m[1]) && !seenImgSrcs.has(m[1])) {
          seenImgSrcs.add(m[1]);
          attachments.push({
            type: "image",
            src: m[1],
            name: `Sticker_${1000 + idx}_${attachments.length + 1}.png`,
            alt: (el.getAttribute("aria-label") || "Sticker").trim()
          });
        }
      }

      const mediaNodes = row.querySelectorAll('video, audio, a[download], a[href*="fbcdn.net"]');
      for (let i = 0; i < mediaNodes.length; i++) {
        const node = mediaNodes[i];
        const tag = node.tagName;
        if (tag === "VIDEO") {
          attachments.push({
            type: "video",
            src: node.currentSrc || node.src || "",
            poster: node.poster || "",
            name: `VID_${1000 + idx}.mp4`
          });
        } else if (tag === "AUDIO") {
          attachments.push({
            type: "audio",
            src: node.currentSrc || node.src || "",
            name: `Voice_${1000 + idx}.mp3`
          });
        } else if (tag === "A") {
          const label = extractTextWithEmoji(node);
          if (label && label.length < 120 && !node.querySelector("img")) {
            attachments.push({
              type: "file",
              href: node.href,
              name: label
            });
          }
        }
      }

      // Extract text nodes inside [dir="auto"] (scoped STRICTLY inside this row)
      const dirAutoEls = Array.from(row.querySelectorAll('[dir="auto"]'));
      if (dirAutoEls.length === 0 && row.matches('[dir="auto"]')) {
        dirAutoEls.push(row);
      }

      const textParts = [];
      const capturedDirEls = new Set();
      let primaryBubbleEl = null;
      let srSenderName = "";
      let srTimeLabel = "";
      let srIsMine = false;

      for (const el of dirAutoEls) {
        if (el.closest('[aria-hidden="true"]')) continue;

        // Skip nested [dir="auto"] ONLY if a strict ancestor inside this row was already captured
        let ancestor = el.parentElement;
        let alreadyCaptured = false;
        while (ancestor && ancestor !== row) {
          if (capturedDirEls.has(ancestor)) {
            alreadyCaptured = true;
            break;
          }
          ancestor = ancestor.parentElement;
        }
        if (alreadyCaptured) continue;

        // Skip wrapper divs that have no direct text/img and only wrap block [dir="auto"] children
        const hasDirectContent = Array.from(el.childNodes).some(
          (n) =>
            (n.nodeType === Node.TEXT_NODE && (n.nodeValue || "").trim().length > 0) ||
            (n.nodeType === Node.ELEMENT_NODE && n.tagName === "IMG")
        );
        if (!hasDirectContent && el.querySelector('div[dir="auto"], p[dir="auto"]')) {
          continue;
        }

        const txt = extractTextWithEmoji(el);
        if (!txt) continue;

        // Harvest metadata from Messenger screen-reader announcement spans
        // (e.g. "Nhập, Tin nhắn do ThangDBRR gửi lúc Thứ Tư 19:35ch: Nah") and skip them
        const srMeta = parseScreenReaderMeta(txt);
        if (srMeta) {
          if (srMeta.isMine) srIsMine = true;
          if (srMeta.sender && !srSenderName) srSenderName = srMeta.sender;
          if (srMeta.time && !srTimeLabel) srTimeLabel = srMeta.time;
          capturedDirEls.add(el);
          continue;
        }

        if (IGNORE_LABELS_REGEX.test(txt)) continue;

        // Skip any other visually-hidden screen-reader-only spans inside the row
        if (isVisuallyHidden(el, row)) {
          capturedDirEls.add(el);
          continue;
        }

        // Skip tiny reaction pill counters like "❤️ 2"
        if (/^[\p{Emoji}\uFE0F\u200D\s]{1,6}\d*$/u.test(txt) && txt.length <= 6) {
          // Keep standalone emoji messages if it's the only text in the row
          if (dirAutoEls.length > 1) continue;
        }
        capturedDirEls.add(el);
        textParts.push({ text: txt, el });
        if (!primaryBubbleEl) primaryBubbleEl = el;
      }

      // Fallback text extraction when Meta renders bubbles with dir="ltr"/dir="rtl"/presentation instead of dir="auto"
      if (textParts.length === 0 && attachments.length === 0) {
        const altTextEls = Array.from(
          row.querySelectorAll('[dir="ltr"], [dir="rtl"], [role="presentation"]')
        );
        const seenFallback = new Set();
        for (const el of altTextEls) {
          if (el.closest('[aria-hidden="true"], button, [role="tooltip"], [role="menu"]')) continue;
          if (el.querySelector('[dir="ltr"], [dir="rtl"], [role="presentation"]')) continue;
          const txt = extractTextWithEmoji(el);
          if (!txt || seenFallback.has(txt)) continue;
          const srMeta = parseScreenReaderMeta(txt);
          if (srMeta) {
            if (srMeta.isMine) srIsMine = true;
            if (srMeta.sender && !srSenderName) srSenderName = srMeta.sender;
            if (srMeta.time && !srTimeLabel) srTimeLabel = srMeta.time;
            continue;
          }
          if (IGNORE_LABELS_REGEX.test(txt) || isVisuallyHidden(el, row)) continue;
          seenFallback.add(txt);
          textParts.push({ text: txt, el });
          if (!primaryBubbleEl) primaryBubbleEl = el;
        }
      }

      // Detect standalone date/time divider rows (avoid reflow unless needed)
      if (attachments.length === 0 && textParts.length <= 1) {
        const candidate = textParts[0]
          ? textParts[0].text
          : (row.textContent || "").trim();
        if (
          candidate &&
          candidate.length <= 36 &&
          (DATE_DIVIDER_REGEX.test(candidate) || TIME_REGEX.test(candidate))
        ) {
          const isExplicitBreak = Boolean(
            row.querySelector("h4, h5, span[data-scope='date_break']")
          );
          if (isExplicitBreak) {
            currentTimeDivider = candidate;
            continue;
          }
          const rEl = textParts[0] ? textParts[0].el : row;
          const rRect = rEl.getBoundingClientRect();
          const centered =
            mainRect.width > 100 && Math.abs(rRect.left + rRect.width / 2 - mainCenter) < 65;
          if (centered) {
            currentTimeDivider = candidate;
            continue;
          }
        }
      }

      // Fallback for standalone large emoji or classic Messenger SVG thumbs-up like
      if (textParts.length === 0 && attachments.length === 0) {
        if (standaloneEmoji) {
          textParts.push({ text: standaloneEmoji, el: row });
        } else {
          const svgs = row.querySelectorAll("svg[aria-label]");
          for (let i = 0; i < svgs.length; i++) {
            const label = svgs[i].getAttribute("aria-label") || "";
            if (/(?:thumbs up|ngón cái|like, thumbs up)/i.test(label)) {
              const r = svgs[i].getBoundingClientRect();
              if (r.width >= 24 || r.height >= 24) {
                textParts.push({ text: "👍", el: svgs[i] });
                if (!primaryBubbleEl) primaryBubbleEl = svgs[i];
                break;
              }
            }
          }
        }
      }

      if (textParts.length === 0 && attachments.length === 0) continue;

      // Determine outgoing (isMine) vs incoming
      let isMine = srIsMine;
      if (!isMine) {
        const metaNodes = row.querySelectorAll("h4, h5, span, [aria-label]");
        const metaLimit = Math.min(metaNodes.length, 16);
        for (let i = 0; i < metaLimit; i++) {
          const n = metaNodes[i];
          const tc = n.textContent || "";
          const al = n.getAttribute("aria-label") || "";
          if (!srSenderName || !srTimeLabel) {
            const srMeta = parseScreenReaderMeta(tc) || parseScreenReaderMeta(al);
            if (srMeta) {
              if (srMeta.sender && !srSenderName) srSenderName = srMeta.sender;
              if (srMeta.time && !srTimeLabel) srTimeLabel = srMeta.time;
              if (srMeta.isMine) {
                isMine = true;
                break;
              }
            }
          }
          if (OUTGOING_MARKER_REGEX.test(tc) || OUTGOING_MARKER_REGEX.test(al)) {
            isMine = true;
            break;
          }
        }
      }
      if (!isMine) {
        const probeEl =
          primaryBubbleEl ||
          row.querySelector("img[src]") ||
          row.querySelector("video") ||
          row;
        const bRect = probeEl.getBoundingClientRect();
        if (bRect.width > 0 && mainRect.width > 200) {
          const bCenter = bRect.left + bRect.width / 2;
          // Outgoing bubbles sit on the right half of [role="main"]
          if (bCenter > mainCenter + 24) {
            isMine = true;
          }
        }
      }

      // Separate leading sender header & quoted reply vs actual message body
      let quotedText = "";
      let bodyLines = textParts.map((p) => p.text);

      // Strip leading sender-name heading (e.g. nickname "ThangDBRR" rendered above the first bubble)
      if (!isMine && bodyLines.length >= 1) {
        const firstLine = bodyLines[0];
        const matchesSenderLabel =
          (srSenderName && firstLine === srSenderName) ||
          (threadName && firstLine === threadName) ||
          (rowSenderFromAlt && firstLine === rowSenderFromAlt);
        if (matchesSenderLabel && (bodyLines.length >= 2 || attachments.length > 0)) {
          bodyLines = bodyLines.slice(1);
        }
      }

      if (bodyLines.length >= 2) {
        if (
          /^(?:replied to|đã trả lời|you replied to|bạn đã trả lời)/i.test(bodyLines[0])
        ) {
          quotedText = bodyLines[1] || "";
          bodyLines = bodyLines.slice(2);
          if (bodyLines.length === 0 && quotedText) {
            bodyLines = [quotedText];
            quotedText = "";
          }
        }
      }

      const bodyText = bodyLines.join("\n").trim();
      if (!bodyText && attachments.length === 0) continue;

      // Prefer screen-reader nickname (consistent across rows) over avatar img.alt (real profile name)
      const senderName = isMine
        ? "__ME__"
        : srSenderName || rowSenderFromAlt || threadName || "Contact";

      const keySeed = bodyText
        ? bodyText.slice(0, 12)
        : (attachments[0] && (attachments[0].src || attachments[0].name || "").slice(-12)) || "att";

      messages.push({
        id: `m_${idx}_${keySeed}`,
        isMine,
        senderName,
        senderAvatar: isMine ? "" : rowSenderAvatar || (activeConv && activeConv.avatar) || "",
        text: bodyText,
        quotedText,
        attachments,
        timeLabel: srTimeLabel || currentTimeDivider,
        _srSender: srSenderName,
        _altSender: rowSenderFromAlt
      });
    }

    // Unify incoming sender name in 1-on-1 chats (prevents nickname vs real profile name split)
    if (messages.length > 0) {
      const srSenders = new Set();
      const altSenders = new Set();
      for (const m of messages) {
        if (m.isMine) continue;
        if (m._srSender) srSenders.add(m._srSender);
        if (m._altSender) altSenders.add(m._altSender);
      }
      const isSingleIncomingPeer =
        Boolean(threadName) &&
        !threadName.includes(",") &&
        srSenders.size <= 1 &&
        altSenders.size <= 1;
      const canonicalPeer = isSingleIncomingPeer
        ? Array.from(srSenders)[0] || threadName
        : null;

      for (const m of messages) {
        if (!m.isMine && canonicalPeer) {
          m.senderName = canonicalPeer;
        }
        delete m._srSender;
        delete m._altSender;
      }
    }

    return {
      id: urlId || (activeConv && activeConv.id) || null,
      name: threadName || "Inbox",
      avatar: (activeConv && activeConv.avatar) || "",
      messages,
      status: detectThreadStatus(main, rows, messages)
    };
  }

  function clickMountedConversation(threadId) {
    const entries = getConversationEntries();
    for (const entry of entries) {
      if (entry.id === threadId) {
        entry.a.click();
        return true;
      }
    }
    return false;
  }

  function openConversation(threadId) {
    if (!threadId) return false;
    // Fast path: anchor is currently mounted in Messenger's sidebar
    if (clickMountedConversation(threadId)) return true;

    // Virtualized fallback: seek Messenger's hidden sidebar to where this conversation was seen, then click
    const cached = cachedConversations.find((c) => c.id === threadId);
    const scroller = findSidebarScroller();
    if (!scroller || !cached) return false;

    const targetTop = typeof cached._sidebarScrollTop === "number" ? cached._sidebarScrollTop : 0;
    const seekTargets = [targetTop];
    if (targetTop > 0) seekTargets.push(0);

    (async () => {
      for (const pos of seekTargets) {
        scroller.scrollTop = pos;
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
        for (let attempt = 0; attempt < 8; attempt++) {
          await new Promise((r) => setTimeout(r, 60));
          if (clickMountedConversation(threadId)) return;
        }
      }
    })();

    return true;
  }

  function getDebugInfo() {
    const main = findMainElement();
    const { msgGrid, rows } = findMessageContainerAndRows(main);
    const sbScroller = findSidebarScroller();
    const thScroller = findThreadScroller(main, msgGrid, rows);
    return {
      url: window.location.href,
      urlThreadId: getCurrentThreadIdFromUrl(),
      allMains: document.querySelectorAll('[role="main"]').length,
      hasMain: Boolean(main),
      hasMsgGrid: Boolean(msgGrid),
      msgGridRole: msgGrid ? msgGrid.getAttribute("role") : null,
      msgGridAria: msgGrid ? msgGrid.getAttribute("aria-label") : null,
      rowCount: rows.length,
      conversationCount: getConversationEntries(main).length,
      cachedConversationCount: cachedConversations.length,
      sidebarScroller: sbScroller
        ? { top: Math.round(sbScroller.scrollTop), h: sbScroller.scrollHeight, ch: sbScroller.clientHeight }
        : null,
      threadScroller: thScroller
        ? {
            top: Math.round(thScroller.scrollTop),
            h: thScroller.scrollHeight,
            ch: thScroller.clientHeight,
            dir: window.getComputedStyle(thScroller).flexDirection
          }
        : null,
      hasComposer: Boolean(findComposer(main)),
      hasBlockingDialog: hasBlockingMessengerDialog(main)
    };
  }

  function findComposer(rootOverride = null) {
    const main = rootOverride || findMainElement() || document;
    const candidates = Array.from(
      main.querySelectorAll('[role="textbox"][contenteditable="true"], div[contenteditable="true"]')
    ).filter((el) => isOutsideOverlay(el) && !el.closest('[aria-hidden="true"], [hidden]'));
    // Prefer the one near the bottom of the screen (the message input, not search)
    candidates.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
    return candidates[0] || null;
  }

  const LIKE_BUTTON_REGEX = /(?:send a like|gửi lượt thích|thumbs up|thích)/i;

  function findSendButton(rootOverride = null) {
    const main = rootOverride || findMainElement() || document;
    const selectors = [
      '[aria-label="Press enter to send"]',
      '[aria-label="Send"]',
      '[aria-label="Nhấn Enter để gửi"]',
      '[aria-label="Gửi"]',
      '[aria-label*="Press enter to send" i]',
      '[aria-label*="Nhấn Enter để gửi" i]',
      '[aria-label="Enviar"]',
      '[aria-label="Envoyer"]',
      '[aria-label="Senden"]',
      '[aria-label="送信"]',
      '[aria-label="보내기"]',
      '[aria-label="发送"]'
    ];
    for (const sel of selectors) {
      const nodes = main.querySelectorAll(sel);
      for (let i = 0; i < nodes.length; i++) {
        const btn = nodes[i];
        if (!isOutsideOverlay(btn) || btn.closest('[aria-hidden="true"], [hidden]')) continue;
        const label = btn.getAttribute("aria-label") || "";
        if (LIKE_BUTTON_REGEX.test(label)) continue;
        return btn;
      }
    }
    return null;
  }

  function dispatchEnterKey(editor, shiftKey = false) {
    editor.focus();
    const opts = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      shiftKey,
      bubbles: true,
      cancelable: true
    };
    editor.dispatchEvent(new KeyboardEvent("keydown", opts));
    editor.dispatchEvent(new KeyboardEvent("keypress", opts));
    editor.dispatchEvent(new KeyboardEvent("keyup", opts));
  }

  function dispatchSyntheticPaste(editor, text) {
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", text);
      const pasteEvt = new ClipboardEvent("paste", {
        clipboardData: dt,
        bubbles: true,
        cancelable: true
      });
      editor.dispatchEvent(pasteEvt);
      return true;
    } catch {
      return false;
    }
  }

  async function waitForSendButton(main, timeoutMs = 240) {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const btn = findSendButton(main);
      if (btn) return btn;
      await new Promise((r) => setTimeout(r, 30));
    }
    return null;
  }

  async function insertTextIntoEditor(editor, rawText) {
    const text = String(rawText || "").replace(/\r\n/g, "\n").trim();
    if (!text || !editor) return false;

    editor.focus();

    // Clear any residual text in composer first
    try {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand("delete", false);
    } catch {
      // ignore
    }

    const isMultiline = text.includes("\n");
    let inserted = false;

    if (isMultiline) {
      // Paste preserves newlines cleanly in Meta's Lexical editor
      dispatchSyntheticPaste(editor, text);
      await new Promise((r) => setTimeout(r, 40));
      inserted = Boolean((editor.textContent || "").trim());

      // Line-by-line fallback using Shift+Enter between lines
      if (!inserted) {
        const lines = text.split("\n");
        for (let i = 0; i < lines.length; i++) {
          try {
            if (lines[i]) document.execCommand("insertText", false, lines[i]);
          } catch {
            // ignore
          }
          if (i < lines.length - 1) {
            dispatchEnterKey(editor, true);
          }
        }
        await new Promise((r) => setTimeout(r, 40));
        inserted = Boolean((editor.textContent || "").trim());
      }
    } else {
      // Single-line: execCommand insertText works reliably with Lexical
      try {
        inserted = document.execCommand("insertText", false, text);
      } catch {
        inserted = false;
      }
      await new Promise((r) => setTimeout(r, 35));

      if (!inserted || !(editor.textContent || "").trim()) {
        dispatchSyntheticPaste(editor, text);
        await new Promise((r) => setTimeout(r, 45));
      }
    }

    // Final InputEvent fallback if composer is still empty
    if (!(editor.textContent || "").trim()) {
      try {
        editor.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: text,
            bubbles: true,
            cancelable: true
          })
        );
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 45));
    }

    return Boolean((editor.textContent || "").trim()) || inserted;
  }

  async function sendMessage(rawText) {
    const text = String(rawText || "").replace(/\r\n/g, "\n").trim();
    if (!text) return false;

    const main = findMainElement() || document;
    const editor = findComposer(main);
    if (!editor) return false;

    const ok = await insertTextIntoEditor(editor, text);
    if (!ok) return false;

    // Wait briefly for Meta to swap Like -> Send button after text enters Lexical
    const sendBtn = await waitForSendButton(main, 210);
    if (sendBtn) {
      sendBtn.click();
    }

    await new Promise((r) => setTimeout(r, 60));

    if ((editor.textContent || "").trim()) {
      dispatchEnterKey(editor, false);
      await new Promise((r) => setTimeout(r, 50));
    }

    return true;
  }

  function hasAttachmentPreview(main) {
    if (!main) return false;
    if (
      main.querySelector(
        '[aria-label*="Remove" i], [aria-label*="Gỡ" i], [aria-label*="Xóa tệp" i], [aria-label*="Delete attachment" i]'
      )
    ) {
      return true;
    }
    const imgs = main.querySelectorAll('img[src^="blob:"]');
    for (let i = 0; i < imgs.length; i++) {
      if (isOutsideOverlay(imgs[i]) && isElementVisible(imgs[i], 20)) return true;
    }
    return false;
  }

  function dispatchFilePasteToComposer(editor, files) {
    if (!editor || !files || files.length === 0) return false;
    try {
      editor.focus();
      const dt = new DataTransfer();
      for (const f of files) dt.items.add(f);
      const pasteEvt = new ClipboardEvent("paste", {
        clipboardData: dt,
        bubbles: true,
        cancelable: true
      });
      editor.dispatchEvent(pasteEvt);
      return true;
    } catch {
      return false;
    }
  }

  async function uploadFiles(fileList, captionText = "") {
    const main = findMainElement() || document;
    const files = fileList ? Array.from(fileList) : [];
    // Note: Meta often marks the real hidden <input type="file"> with aria-hidden="true"
    // so only filter out overlay inputs (and skip sidebar inputs when falling back to document)
    let inputs = Array.from(main.querySelectorAll('input[type="file"]')).filter(isOutsideOverlay);
    if (inputs.length === 0 && main !== document) {
      inputs = Array.from(document.querySelectorAll('input[type="file"]')).filter(
        (el) => isOutsideOverlay(el) && !el.closest('[role="banner"]')
      );
    }
    // Prefer multi-file / general attachment input over avatar-only inputs
    inputs.sort((a, b) => {
      const score = (inp) =>
        (inp.multiple ? 2 : 0) + (!inp.accept || inp.accept.includes("*") ? 1 : 0);
      return score(b) - score(a);
    });
    const fileInput = inputs[0];
    const editor = findComposer(main);

    if (files.length === 0) {
      if (fileInput) {
        fileInput.click();
        return true;
      }
      return false;
    }

    if (!fileInput && !editor) return false;

    try {
      let pastedFallbackTried = false;

      if (fileInput) {
        const dt = new DataTransfer();
        for (const f of files) dt.items.add(f);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        fileInput.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (editor) {
        pastedFallbackTried = dispatchFilePasteToComposer(editor, files);
      }

      // Poll until Messenger finishes building attachment preview & exposes Send button (up to 6s)
      const start = Date.now();
      await new Promise((r) => setTimeout(r, 320));
      let readyBtn = null;
      while (Date.now() - start < 6000) {
        readyBtn = findSendButton(main);
        if (readyBtn || hasAttachmentPreview(main)) {
          await new Promise((r) => setTimeout(r, 150));
          readyBtn = findSendButton(main) || readyBtn;
          break;
        }
        // If fileInput didn't trigger a preview within 900ms, try pasting files directly into Lexical composer
        if (!pastedFallbackTried && editor && Date.now() - start >= 900) {
          pastedFallbackTried = dispatchFilePasteToComposer(editor, files);
        }
        await new Promise((r) => setTimeout(r, 240));
      }

      const trimmedCaption = String(captionText || "").trim();
      if (trimmedCaption) {
        const liveEditor = findComposer(main) || editor;
        if (liveEditor) {
          await insertTextIntoEditor(liveEditor, trimmedCaption);
          readyBtn = (await waitForSendButton(main, 200)) || readyBtn;
        }
      }

      if (readyBtn) {
        readyBtn.click();
        return true;
      }
      const liveEditor = findComposer(main) || editor;
      if (liveEditor) {
        dispatchEnterKey(liveEditor, false);
        return true;
      }
      return false;
    } catch {
      if (fileInput) {
        fileInput.click();
        return true;
      }
      return false;
    }
  }

  function isScrollableY(el) {
    if (!el || !isOutsideOverlay(el)) return false;
    try {
      const st = window.getComputedStyle(el);
      const oy = st.overflowY || "";
      if (oy !== "auto" && oy !== "scroll" && oy !== "overlay") return false;
      return el.scrollHeight > el.clientHeight + 10;
    } catch {
      return false;
    }
  }

  function findSidebarScroller(optionalEntries = null) {
    // Strategy 1 (most accurate): walk straight UP from an actual conversation anchor in the DOM
    const entries = optionalEntries || getConversationEntries();
    if (entries.length > 0) {
      let cur = entries[0].a.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (cur.querySelector('[role="textbox"][contenteditable="true"]')) break;
        if (isScrollableY(cur)) return cur;
        cur = cur.parentElement;
      }
    }

    // Strategy 2: fallback scan around sidebar grid/nav containers
    const sidebarCandidates = Array.from(
      document.querySelectorAll('[role="grid"], [role="navigation"], nav')
    ).filter((el) => isOutsideOverlay(el) && isSidebarContainer(el));

    const scrollers = new Set();
    for (const root of sidebarCandidates) {
      let up = root;
      while (up && up !== document.body && up !== document.documentElement) {
        if (up.querySelector('[role="textbox"][contenteditable="true"]')) break;
        if (isScrollableY(up)) scrollers.add(up);
        up = up.parentElement;
      }
      const divs = root.querySelectorAll("div");
      for (let i = 0; i < divs.length; i++) {
        if (isScrollableY(divs[i])) scrollers.add(divs[i]);
      }
    }

    const list = Array.from(scrollers);
    list.sort((a, b) => b.scrollHeight - a.scrollHeight);
    return list[0] || null;
  }

  function getConversationsScrollState() {
    const scroller = findSidebarScroller();
    if (!scroller) return { canScrollNewer: false, canScrollOlder: false };
    return {
      canScrollNewer: scroller.scrollTop > 10,
      canScrollOlder: scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 10
    };
  }

  function scrollConversations(direction = "older") {
    const scroller = findSidebarScroller();
    if (!scroller) return false;
    const step = Math.max(360, Math.round(scroller.clientHeight * 0.85));
    const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    if (direction === "top") {
      scroller.scrollTop = 0;
    } else if (direction === "newer") {
      scroller.scrollTop = Math.max(0, scroller.scrollTop - step);
    } else {
      const nextTop = Math.min(maxTop, scroller.scrollTop + step);
      // Nudge if already at bottom so Messenger's bottom loader sentinel triggers next page fetch
      if (nextTop >= maxTop && scroller.scrollTop >= maxTop - 2 && maxTop > 2) {
        scroller.scrollTop = maxTop - 2;
      }
      scroller.scrollTop = nextTop;
    }
    scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
    if (direction === "older") {
      try {
        scroller.dispatchEvent(
          new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true })
        );
      } catch {
        // ignore
      }
    }
    return true;
  }

  function loadOlderConversations() {
    return scrollConversations("older");
  }

  function findThreadScroller(main, msgGrid, rows) {
    // Strategy 1 (most accurate): walk straight UP from an actual message row
    if (rows && rows.length > 0) {
      let cur = rows[0].parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (isSidebarContainer(cur)) break;
        if (isScrollableY(cur)) return cur;
        cur = cur.parentElement;
      }
    }

    const candidateSet = new Set();
    // Strategy 2: walk UP from msgGrid
    let up = msgGrid;
    while (up && up !== document.body && up !== document.documentElement) {
      if (
        up !== msgGrid &&
        Array.from(up.querySelectorAll('[role="grid"], [role="navigation"]')).some(
          (n) => isOutsideOverlay(n) && isSidebarContainer(n)
        )
      ) {
        break;
      }
      if (isScrollableY(up)) candidateSet.add(up);
      up = up.parentElement;
    }

    // Strategy 3: walk DOWN inside msgGrid / main
    const roots = msgGrid ? [msgGrid, main] : [main];
    for (const root of roots) {
      if (!root) continue;
      if (isScrollableY(root) && !isSidebarContainer(root)) candidateSet.add(root);
      const divs = root.querySelectorAll("div");
      for (let i = 0; i < divs.length; i++) {
        if (isScrollableY(divs[i]) && !isSidebarContainer(divs[i])) candidateSet.add(divs[i]);
      }
      if (candidateSet.size > 0) break;
    }

    const candidates = Array.from(candidateSet);
    candidates.sort((a, b) => b.scrollHeight - a.scrollHeight);
    return candidates[0] || null;
  }

  function loadOlderMessages() {
    const main = findMainElement();
    if (!main) return false;
    const { msgGrid, rows } = findMessageContainerAndRows(main);
    const scroller = findThreadScroller(main, msgGrid, rows);
    if (!scroller) return false;

    const st = window.getComputedStyle(scroller);
    const isColumnReverse = st.flexDirection === "column-reverse";
    const maxOffset = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const step = Math.max(400, Math.round(scroller.clientHeight * 0.9));

    if (isColumnReverse) {
      // In flex-direction: column-reverse, 0 is bottom (newest) and -maxOffset is top (oldest)
      const target = Math.max(-maxOffset, scroller.scrollTop - step);
      if (target <= -maxOffset && scroller.scrollTop <= -maxOffset + 2 && maxOffset > 2) {
        scroller.scrollTop = -maxOffset + 2;
      }
      scroller.scrollTop = target;
    } else {
      const target = Math.max(0, scroller.scrollTop - step);
      if (target === 0 && scroller.scrollTop <= 2) {
        scroller.scrollTop = 2;
      }
      scroller.scrollTop = target;
    }

    scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
    try {
      scroller.dispatchEvent(
        new WheelEvent("wheel", { deltaY: -350, bubbles: true, cancelable: true })
      );
    } catch {
      // ignore
    }
    return true;
  }

  function startObserving(onChange) {
    let timer = null;
    let lastHiddenSync = 0;

    const schedule = () => {
      if (timer) return;
      const delay = document.hidden ? 2000 : 220;
      timer = setTimeout(() => {
        timer = null;
        if (document.hidden) {
          const now = Date.now();
          if (now - lastHiddenSync < 5000) return;
          lastHiddenSync = now;
        }
        onChange();
      }, delay);
    };

    const observer = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const target = mutations[i].target;
        if (!target || !isOutsideOverlay(target)) continue;
        const el = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (el && el.closest('[role="banner"]')) continue;
        schedule();
        break;
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    const interval = setInterval(() => {
      if (document.hidden) {
        const now = Date.now();
        if (now - lastHiddenSync < 8000) return;
        lastHiddenSync = now;
      }
      onChange();
    }, 3000);

    const onVisibility = () => {
      if (!document.hidden) onChange();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer.disconnect();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer) clearTimeout(timer);
    };
  }

  return {
    findMainElement,
    getConversations,
    clearConversationCache,
    getActiveThread,
    openConversation,
    sendMessage,
    uploadFiles,
    loadOlderMessages,
    loadOlderConversations,
    scrollConversations,
    getConversationsScrollState,
    startObserving,
    getDebugInfo
  };
})();
