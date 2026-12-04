/* Mess2Mail — 100% Exact Live mail.google.com (2026) Assets & Inline Header SVGs */
window.MGM_ICONS = (() => {
  function assetUrl(relPath) {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
      return chrome.runtime.getURL(relPath);
    }
    return relPath;
  }

  function gm3(file, size = 20, cls = "mgm-gm3-icon") {
    return `<img src="${assetUrl("assets/gm3/" + file)}" width="${size}" height="${size}" alt="" class="${cls}" draggable="false" />`;
  }

  function rawImg(file, w, h, cls = "mgm-raw-icon") {
    return `<img src="${assetUrl("assets/" + file)}" width="${w}" height="${h}" alt="" class="${cls}" draggable="false" />`;
  }

  return {
    assetUrl,
    faviconDataUrl: assetUrl("assets/favicon_gmail_2026_v2.ico"),

    /* Official 2026 Gradient Gmail Header Lockup Logos (2x Retina) */
    gmailLockupLight: rawImg("gmail_lockup_light.png", 109, 40, "mgm-lockup-img"),
    gmailLockupDark: rawImg("gmail_lockup_dark.png", 109, 40, "mgm-lockup-img"),

    /* Exact Header SVGs from live mail.google.com DOM (24x24, fill currentColor #444746) */
    menu: `<svg focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"></path></svg>`,
    search: `<svg focusable="false" height="24" viewBox="0 0 24 24" width="24" fill="currentColor"><path d="M20.49,19l-5.73-5.73C15.53,12.2,16,10.91,16,9.5C16,5.91,13.09,3,9.5,3S3,5.91,3,9.5C3,13.09,5.91,16,9.5,16 c1.41,0,2.7-0.47,3.77-1.24L19,20.49L20.49,19z M5,9.5C5,7.01,7.01,5,9.5,5S14,7.01,14,9.5S11.99,14,9.5,14S5,11.99,5,9.5z"></path></svg>`,
    tune: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"></path></svg>`,
    help: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z"></path></svg>`,
    settings: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13.85 22.25h-3.7c-.74 0-1.36-.54-1.45-1.27l-.27-1.89c-.27-.14-.53-.29-.79-.46l-1.8.72c-.7.26-1.47-.03-1.81-.65L2.2 15.53c-.35-.66-.2-1.44.36-1.88l1.53-1.19c-.01-.15-.02-.3-.02-.46 0-.15.01-.31.02-.46l-1.52-1.19c-.59-.45-.74-1.26-.37-1.88l1.85-3.19c.34-.62 1.11-.9 1.79-.63l1.81.73c.26-.17.52-.32.78-.46l.27-1.91c.09-.7.71-1.25 1.44-1.25h3.7c.74 0 1.36.54 1.45 1.27l.27 1.89c.27.14.53.29.79.46l1.8-.72c.71-.26 1.48.03 1.82.65l1.84 3.18c.36.66.2 1.44-.36 1.88l-1.52 1.19c.01.15.02.3.02.46s-.01.31-.02.46l1.52 1.19c.56.45.72 1.23.37 1.86l-1.86 3.22c-.34.62-1.11.9-1.8.63l-1.8-.72c-.26.17-.52.32-.78.46l-.27 1.91c-.1.68-.72 1.22-1.46 1.22zm-3.23-2h2.76l.37-2.55.53-.22c.44-.18.88-.44 1.34-.78l.45-.34 2.38.96 1.38-2.4-2.03-1.58.07-.56c.03-.26.06-.51.06-.78s-.03-.53-.06-.78l-.07-.56 2.03-1.58-1.39-2.4-2.39.96-.45-.35c-.42-.32-.87-.58-1.33-.77l-.52-.22-.37-2.55h-2.76l-.37 2.55-.53.21c-.44.19-.88.44-1.34.79l-.45.33-2.38-.95-1.39 2.39 2.03 1.58-.07.56a7 7 0 0 0-.06.79c0 .26.02.53.06.78l.07.56-2.03 1.58 1.38 2.4 2.39-.96.45.35c.43.33.86.58 1.33.77l.53.22.38 2.55z"></path><circle cx="12" cy="12" r="3.5"></circle></svg>`,
    geminiSpark: `<img src="${assetUrl("assets/gm3/gemini.png")}" width="22" height="22" alt="Gemini" class="mgm-raw-icon" draggable="false" />`,
    geminiSparkSmall: `<img src="${assetUrl("assets/gm3/gemini.png")}" width="16" height="16" alt="" class="mgm-raw-icon" draggable="false" />`,
    apps: `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M6,8c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM12,20c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM6,20c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM6,14c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM12,14c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM16,6c0,1.1 0.9,2 2,2s2,-0.9 2,-2 -0.9,-2 -2,-2 -2,0.9 -2,2zM12,8c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM18,14c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM18,20c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2z"></path></svg>`,

    /* Sidebar Icons (Exact GM3 2x PNGs) */
    compose: gm3("compose.png", 24, "mgm-gm3-icon mgm-compose-ico"),
    inboxActive: gm3("inbox_active.png", 20, "mgm-raw-icon"),
    inbox: gm3("inbox.png", 20),
    starOutline: gm3("star.png", 20),
    starFilled: gm3("star_filled.png", 20, "mgm-raw-icon"),
    snooze: gm3("snooze.png", 20),
    sent: gm3("sent.png", 20),
    drafts: gm3("drafts.png", 20),
    purchases: gm3("purchases.png", 20),
    expandMore: gm3("expand_more.png", 20),
    plus: gm3("add_large.png", 20),
    railPlus: gm3("rail_add.png", 20, "mgm-gm3-icon mgm-hdr-ico"),
    label: gm3("label.png", 20),

    /* Category Tab Icons (Exact GM3 Active & Inactive PNGs) */
    tabPrimary: gm3("inbox.png", 20),
    tabPrimaryActive: gm3("inbox_primary.png", 20, "mgm-raw-icon"),
    tabPromotions: gm3("promotions.png", 20),
    tabPromotionsActive: gm3("promotions_active.png", 20, "mgm-raw-icon"),
    tabSocial: gm3("social.png", 20),
    tabSocialActive: gm3("social_active.png", 20, "mgm-raw-icon"),
    tabUpdates: gm3("updates.png", 20),
    tabUpdatesActive: gm3("updates_active.png", 20, "mgm-raw-icon"),

    /* Toolbar, Row & Thread Icons (20x20 exact GM3) */
    checkboxOutline: gm3("checkbox.png", 20),
    checkboxChecked: gm3("checkbox_checked.png", 20),
    arrowDropDown: gm3("dropdown.png", 20),
    refresh: gm3("refresh.png", 20),
    moreVert: gm3("more_vert.png", 20),
    chevronLeft: gm3("chevron_left.png", 20),
    chevronRight: gm3("chevron_right.png", 20),
    hideSidePanel: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8.59,16.59L13.17,12L8.59,7.41L10,6l6,6l-6,6L8.59,16.59z"></path></svg>`,
    keyboard: gm3("keyboard.png", 20, "mgm-gm3-icon mgm-hdr-ico"),
    arrowBack: gm3("arrow_back.png", 20),
    archive: gm3("archive.png", 20),
    report: gm3("report.png", 20),
    trash: gm3("delete.png", 20),
    markRead: gm3("mark_read.png", 20),
    markUnread: gm3("mark_unread.png", 20),
    print: gm3("print.png", 20),
    openInNew: gm3("open_in_new.png", 20),
    reply: gm3("reply.png", 20),
    forward: gm3("forward.png", 20),
    attach: gm3("attach.png", 20),
    link: gm3("link.png", 20),
    emoji: gm3("emoji.png", 20),
    drive: gm3("drive.png", 20),
    image: gm3("image.png", 20),
    lockClock: gm3("lock_clock.png", 20),
    signaturePen: gm3("pen.png", 20),
    textFormat: gm3("format_text.png", 20),
    close: gm3("close.png", 20),
    minimize: gm3("minimize.png", 18),

    /* Optional Left App Rail Icons */
    railMail: gm3("inbox_active.png", 20, "mgm-raw-icon"),
    railChat: gm3("sent.png", 20),
    railMeet: gm3("open_in_new.png", 20),

    /* Right Workspace Companion Icons (Exact 2026 official PNGs from live mail.google.com) */
    gCalendar: rawImg("calendar.png", 20, 20),
    gKeep: rawImg("keep.png", 20, 20),
    gTasks: rawImg("tasks.png", 20, 20),
    gContacts: rawImg("contacts.png", 20, 20)
  };
})();
