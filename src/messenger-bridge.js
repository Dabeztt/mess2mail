/* ============================================================================
   Mess2Mail — Messenger DOM Bridge & Live Sync Engine
   Reads conversations & messages from live Messenger DOM (messenger.com &
   facebook.com/messages, EN & VI, regular & E2EE) and bridges send/upload/nav.
   ============================================================================ */

window.MGM_BRIDGE = (() => {
  const ROOT_ID = "mgm-root";

  const TIME_REGEX =
    /^(?:\d+\s?(?:s|m|h|d|w|y|sec|min|hr|phút|giờ|ngày|tuần|năm)|just now|vừa xong|yesterday|hôm qua|today|hôm nay|mon|tue|wed|thu|fri|sat|sun|t[2-7]|cn|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2}|\d{1,2}\s+thg\s+\d{1,2}|\d{1,2}:\d{2}(?:\s?[ap]m)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)$/i;

  const DATE_DIVIDER_REGEX =
    /^(?:today|yesterday|hôm nay|hôm qua|mon|tue|wed|thu|fri|sat|sun|thứ\s?[2-7]|chủ nhật|t[2-7]|cn|\d{1,2}:\d{2}|\d{1,2}\s+thg\s+\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2})/i;

  const IGNORE_LABELS_REGEX =
    /^(?:you sent|bạn đã gửi|sent|delivered|seen|đã gửi|đã nhận|đã xem|edited|đã chỉnh sửa|reply|trả lời|react|bày tỏ cảm xúc|more|xem thêm|enter|active now|đang hoạt động|messenger|end-to-end encrypted|được mã hóa đầu cuối)$/i;

  const OUTGOING_MARKER_REGEX =
    /\b(?:you sent|you replied|you unsent|bạn đã gửi|bạn đã trả lời|bạn đã thu hồi)\b/i;

  function isOutsideOverlay(el) {
    if (!el) return false;
    const elem = el.nodeType === Node.ELEMENT_NODE ? el : el.parentElement;
    return Boolean(elem && !elem.closest(`#${ROOT_ID}`));
  }

  function extractThreadId(hrefOrPath) {
    if (!hrefOrPath) return null;
    const m = String(hrefOrPath).match(/\/(?:e2ee\/)?t\/([^/?#]+)/);
    return m ? m[1] : null;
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

  function getConversations() {
    const anchors = Array.from(document.querySelectorAll('a[href*="/t/"]')).filter(
      isOutsideOverlay
    );

    const seen = new Set();
    const list = [];
    const currentUrlId = getCurrentThreadIdFromUrl();

    for (const a of anchors) {
      const href = a.getAttribute("href") || "";
      const id = extractThreadId(href);
      if (!id || seen.has(id)) continue;

      // Skip links inside [role="main"] (e.g., profile links or shared thread links)
      if (a.closest('[role="main"]')) continue;

      seen.add(id);

      // Extract distinct text pieces
      const rawParts = [];
      const spans = a.querySelectorAll('span[dir="auto"], span');
      for (const sp of spans) {
        if (sp.children.length > 0 && !sp.querySelector("img")) continue;
        const txt = extractTextWithEmoji(sp);
        if (!txt) continue;
        if (txt === "·" || txt === "•" || txt === "-" || txt === "—") continue;
        if (/^(?:active now|đang hoạt động|active \d+)/i.test(txt)) continue;
        if (rawParts.length && rawParts[rawParts.length - 1] === txt) continue;
        rawParts.push(txt);
      }

      // Deduplicate substring overlap caused by nested spans
      const cleanParts = [];
      for (const p of rawParts) {
        if (!cleanParts.includes(p)) cleanParts.push(p);
      }

      const name = cleanParts[0] || a.getAttribute("aria-label") || `User ${id.slice(-4)}`;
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
        a.getAttribute("aria-label") || "",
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
        for (let i = 0; i < Math.min(smallEls.length, 40); i++) {
          if (isElementUnreadBlueDot(smallEls[i])) {
            unread = true;
            break;
          }
        }
      }

      if (!unread && snippet) {
        // Bold snippet strongly indicates unread in Messenger
        const candidateSpans = a.querySelectorAll('span[dir="auto"]');
        if (candidateSpans.length >= 2) {
          const fw = parseInt(window.getComputedStyle(candidateSpans[1]).fontWeight, 10);
          if (fw >= 600) unread = true;
        }
      }

      // Avatar URL
      let avatar = "";
      const imgs = a.querySelectorAll("img");
      for (const img of imgs) {
        const w = img.width || img.naturalWidth || 0;
        if (w >= 24 && img.src) {
          avatar = img.src;
          break;
        }
      }

      const active =
        a.getAttribute("aria-current") === "page" ||
        (currentUrlId && currentUrlId === id);

      list.push({
        id,
        href,
        name: name.slice(0, 60),
        snippet: snippet || "...",
        time: time || "",
        unread,
        active: Boolean(active),
        avatar,
        element: a
      });
    }

    return list;
  }

  function findMainElement() {
    const mains = Array.from(document.querySelectorAll('[role="main"]')).filter(
      isOutsideOverlay
    );
    return mains[0] || null;
  }

  function getActiveThread(conversations = []) {
    const main = findMainElement();
    const urlId = getCurrentThreadIdFromUrl();
    const activeConv =
      conversations.find((c) => c.id === urlId) ||
      conversations.find((c) => c.active) ||
      null;

    if (!main) {
      return {
        id: urlId || (activeConv && activeConv.id) || null,
        name: (activeConv && activeConv.name) || "",
        avatar: (activeConv && activeConv.avatar) || "",
        messages: []
      };
    }

    // Thread display name from header or active conversation
    let threadName = (activeConv && activeConv.name) || "";
    if (!threadName) {
      const heading = main.querySelector("h1, h2, h3");
      if (heading) {
        threadName = extractTextWithEmoji(heading);
      }
    }

    const mainRect = main.getBoundingClientRect();
    const mainCenter = mainRect.left + mainRect.width / 2;

    // Locate message rows inside [role="main"]
    const msgGrid =
      main.querySelector('[role="grid"][aria-label*="Message" i]') ||
      main.querySelector('[role="grid"][aria-label*="Tin nhắn" i]') ||
      main.querySelector('[role="log"]') ||
      main.querySelector('[role="grid"]') ||
      main;

    const rows = Array.from(msgGrid.querySelectorAll('[role="row"]')).filter(
      (r) => isOutsideOverlay(r) && !r.querySelector('[contenteditable="true"]')
    );

    const messages = [];
    let currentTimeDivider = "";

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const rowTextRaw = (row.innerText || "").trim();

      // Check for images/videos/audio/files first
      const attachments = [];
      const imgs = Array.from(row.querySelectorAll("img"));
      let rowSenderAvatar = "";
      let rowSenderFromAlt = "";

      for (const img of imgs) {
        const rect = img.getBoundingClientRect();
        const w = rect.width || img.width || img.naturalWidth || 0;
        const h = rect.height || img.height || img.naturalHeight || 0;
        const alt = (img.getAttribute("alt") || "").trim();

        // Tiny emoji inside text (<= 24px)
        if (w > 0 && w <= 24 && h <= 24) continue;

        // Small sender avatar (24px - 38px) positioned near left side
        if (w >= 24 && w <= 38 && h >= 24 && h <= 38) {
          if (rect.left < mainRect.left + 90) {
            rowSenderAvatar = img.src;
            if (alt && alt.length > 1 && alt.length < 50 && !/^[\p{Emoji}\s]+$/u.test(alt)) {
              rowSenderFromAlt = alt;
            }
          }
          continue;
        }

        // Actual photo / sticker / GIF attachment
        if (img.src && (w >= 44 || h >= 44 || img.naturalWidth >= 60)) {
          attachments.push({
            type: "image",
            src: img.src,
            name: `IMG_${1000 + idx}_${attachments.length + 1}.jpg`,
            alt: alt || "Image"
          });
        }
      }

      for (const video of row.querySelectorAll("video")) {
        attachments.push({
          type: "video",
          src: video.currentSrc || video.src || "",
          poster: video.poster || "",
          name: `VID_${1000 + idx}.mp4`
        });
      }

      for (const audio of row.querySelectorAll("audio")) {
        attachments.push({
          type: "audio",
          src: audio.currentSrc || audio.src || "",
          name: `Voice_${1000 + idx}.mp3`
        });
      }

      for (const fileLink of row.querySelectorAll('a[download], a[href*="fbcdn.net"]')) {
        const label = extractTextWithEmoji(fileLink);
        if (label && label.length < 120 && !fileLink.querySelector("img")) {
          attachments.push({
            type: "file",
            href: fileLink.href,
            name: label
          });
        }
      }

      // Extract text nodes inside [dir="auto"]
      const dirAutoEls = Array.from(row.querySelectorAll('[dir="auto"]'));
      const textParts = [];
      let primaryBubbleEl = null;

      for (const el of dirAutoEls) {
        // Skip nested [dir="auto"] if parent already captured
        if (el.parentElement && el.parentElement.closest('[dir="auto"]')) continue;
        const txt = extractTextWithEmoji(el);
        if (!txt) continue;
        if (IGNORE_LABELS_REGEX.test(txt)) continue;
        // Skip tiny reaction pill counters like "❤️ 2"
        if (/^[\p{Emoji}\uFE0F\u200D\s]{1,6}\d*$/u.test(txt) && txt.length <= 6) {
          // Keep standalone emoji messages if it's the only text in the row
          if (dirAutoEls.length > 1) continue;
        }
        textParts.push({ text: txt, el });
        if (!primaryBubbleEl) primaryBubbleEl = el;
      }

      // Detect standalone date/time divider rows
      if (attachments.length === 0 && textParts.length <= 1) {
        const candidate = textParts[0] ? textParts[0].text : rowTextRaw;
        if (
          candidate &&
          candidate.length <= 36 &&
          (DATE_DIVIDER_REGEX.test(candidate) || TIME_REGEX.test(candidate))
        ) {
          // Verify centered or header-like divider
          const rEl = textParts[0] ? textParts[0].el : row;
          const rRect = rEl.getBoundingClientRect();
          const centered = Math.abs(rRect.left + rRect.width / 2 - mainCenter) < 65;
          if (centered || row.querySelector("h4, h5, span[data-scope='date_break']")) {
            currentTimeDivider = candidate;
            continue;
          }
        }
      }

      if (textParts.length === 0 && attachments.length === 0) continue;

      // Determine outgoing (isMine) vs incoming
      let isMine = false;
      const headingsAndAria = Array.from(
        row.querySelectorAll("h4, h5, span, [aria-label]")
      )
        .slice(0, 12)
        .map((n) => (n.textContent || "") + " " + (n.getAttribute("aria-label") || ""))
        .join(" ");

      if (OUTGOING_MARKER_REGEX.test(headingsAndAria)) {
        isMine = true;
      } else {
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

      // Separate quoted reply vs actual body if there are multiple textParts
      let quotedText = "";
      let bodyLines = textParts.map((p) => p.text);
      if (bodyLines.length >= 2) {
        // Check if first line is a sender label or reply header
        if (
          /^(?:replied to|đã trả lời|you replied to|bạn đã trả lời)/i.test(bodyLines[0])
        ) {
          quotedText = bodyLines[1] || "";
          bodyLines = bodyLines.slice(2);
          if (bodyLines.length === 0 && quotedText) {
            bodyLines = [quotedText];
            quotedText = "";
          }
        } else if (!isMine && bodyLines[0] === rowSenderFromAlt) {
          bodyLines = bodyLines.slice(1);
        }
      }

      const bodyText = bodyLines.join("\n").trim();
      if (!bodyText && attachments.length === 0) continue;

      const senderName = isMine
        ? "__ME__"
        : rowSenderFromAlt || threadName || "Contact";

      messages.push({
        id: `m_${idx}_${bodyText.slice(0, 12)}`,
        isMine,
        senderName,
        senderAvatar: isMine ? "" : rowSenderAvatar || (activeConv && activeConv.avatar) || "",
        text: bodyText,
        quotedText,
        attachments,
        timeLabel: currentTimeDivider
      });
    }

    return {
      id: urlId || (activeConv && activeConv.id) || null,
      name: threadName || "Inbox",
      avatar: (activeConv && activeConv.avatar) || "",
      messages
    };
  }

  function openConversation(threadId) {
    if (!threadId) return false;
    const anchors = Array.from(document.querySelectorAll('a[href*="/t/"]')).filter(
      (a) => isOutsideOverlay(a) && !a.closest('[role="main"]')
    );
    for (const a of anchors) {
      if (extractThreadId(a.getAttribute("href")) === threadId) {
        a.click();
        return true;
      }
    }
    return false;
  }

  function findComposer() {
    const main = findMainElement() || document;
    const candidates = Array.from(
      main.querySelectorAll('[role="textbox"][contenteditable="true"], div[contenteditable="true"]')
    ).filter(isOutsideOverlay);
    // Prefer the one near the bottom of the screen (the message input, not search)
    candidates.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
    return candidates[0] || null;
  }

  function findSendButton() {
    const main = findMainElement() || document;
    const selectors = [
      '[aria-label="Press enter to send"]',
      '[aria-label="Send"]',
      '[aria-label="Nhấn Enter để gửi"]',
      '[aria-label="Gửi"]',
      '[aria-label*="Press enter to send" i]',
      '[aria-label*="Nhấn Enter để gửi" i]'
    ];
    for (const sel of selectors) {
      const btn = Array.from(main.querySelectorAll(sel)).find(isOutsideOverlay);
      if (btn) return btn;
    }
    return null;
  }

  async function sendMessage(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return false;

    const editor = findComposer();
    if (!editor) return false;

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

    // Method 1: execCommand insertText (works reliably with Meta's Lexical editor)
    let inserted = false;
    try {
      inserted = document.execCommand("insertText", false, text);
    } catch {
      inserted = false;
    }

    await new Promise((r) => setTimeout(r, 35));

    // Method 2: Synthetic ClipboardEvent paste fallback for Lexical
    if (!inserted || !(editor.textContent || "").trim()) {
      try {
        const dt = new DataTransfer();
        dt.setData("text/plain", text);
        const pasteEvt = new ClipboardEvent("paste", {
          clipboardData: dt,
          bubbles: true,
          cancelable: true
        });
        editor.dispatchEvent(pasteEvt);
      } catch {
        // Final fallback: InputEvent
        editor.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: text,
            bubbles: true,
            cancelable: true
          })
        );
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    // Trigger send via Send button first, then Enter key fallback
    const sendBtn = findSendButton();
    if (sendBtn) {
      sendBtn.click();
    }

    await new Promise((r) => setTimeout(r, 45));

    if ((editor.textContent || "").trim()) {
      editor.focus();
      const enterOpts = {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true
      };
      editor.dispatchEvent(new KeyboardEvent("keydown", enterOpts));
      editor.dispatchEvent(new KeyboardEvent("keypress", enterOpts));
      editor.dispatchEvent(new KeyboardEvent("keyup", enterOpts));
    }

    return true;
  }

  async function uploadFiles(fileList) {
    const main = findMainElement() || document;
    const inputs = Array.from(main.querySelectorAll('input[type="file"]')).filter(
      isOutsideOverlay
    );
    const fileInput = inputs[0];
    if (!fileInput) return false;

    if (fileList && fileList.length > 0) {
      try {
        const dt = new DataTransfer();
        for (const f of fileList) dt.items.add(f);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        // Wait for Messenger to attach preview then send
        setTimeout(() => {
          const btn = findSendButton();
          if (btn) {
            btn.click();
          } else {
            const editor = findComposer();
            if (editor) {
              editor.focus();
              editor.dispatchEvent(
                new KeyboardEvent("keydown", {
                  key: "Enter",
                  code: "Enter",
                  keyCode: 13,
                  which: 13,
                  bubbles: true,
                  cancelable: true
                })
              );
            }
          }
        }, 600);
        return true;
      } catch {
        fileInput.click();
        return true;
      }
    }

    fileInput.click();
    return true;
  }

  function loadOlderMessages() {
    const main = findMainElement();
    if (!main) return false;
    const candidates = Array.from(main.querySelectorAll("div")).filter((el) => {
      if (!isOutsideOverlay(el)) return false;
      const st = window.getComputedStyle(el);
      return (
        (st.overflowY === "auto" || st.overflowY === "scroll") &&
        el.scrollHeight > el.clientHeight + 40
      );
    });
    candidates.sort((a, b) => b.scrollHeight - a.scrollHeight);
    if (candidates[0]) {
      candidates[0].scrollTop = 0;
      candidates[0].dispatchEvent(new Event("scroll", { bubbles: true }));
      return true;
    }
    return false;
  }

  function startObserving(onChange) {
    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        onChange();
      }, 140);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.target && isOutsideOverlay(m.target)) {
          schedule();
          break;
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    const interval = setInterval(onChange, 1800);

    return () => {
      observer.disconnect();
      clearInterval(interval);
      if (timer) clearTimeout(timer);
    };
  }

  return {
    getConversations,
    getActiveThread,
    openConversation,
    sendMessage,
    uploadFiles,
    loadOlderMessages,
    startObserving
  };
})();
