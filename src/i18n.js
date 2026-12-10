/* Mess2Mail - Localization (Tiếng Việt & English) + Realistic Email Formatters */
window.MGM_I18N = (() => {
  const STRINGS = {
    vi: {
      searchPlaceholder: "Tìm kiếm trong thư",
      compose: "Soạn thư",
      inbox: "Hộp thư đến",
      starred: "Có gắn dấu sao",
      snoozed: "Đã tạm ẩn",
      sent: "Đã gửi",
      drafts: "Thư nháp",
      purchases: "Đơn hàng",
      more: "Danh sách mở rộng",
      labels: "Nhãn",
      upgrade: "Nâng cấp",
      tabPrimary: "Chính",
      tabPromotions: "Quảng cáo",
      tabSocial: "Mạng xã hội",
      tabUpdates: "Nội dung cập nhật",
      tabUpdatesSub: "Thông báo & hoạt động nhóm",
      me: "tôi",
      toMe: "tới tôi",
      to: "tới",
      reply: "Trả lời",
      forward: "Chuyển tiếp",
      send: "Gửi",
      replyPlaceholder: "Nhập nội dung phản hồi...",
      loadOlder: "Hiển thị các thư cũ hơn trong chuỗi",
      noConversations: "Không có thư nào trong mục này.",
      loadingInbox: "Đang tải hộp thư đến...",
      loadingThread: "Đang tải nội dung thư...",
      threadBlockedDialog:
        "Messenger đang yêu cầu xác minh bên dưới (ví dụ: nhập mã PIN mã hóa đầu cuối). Hãy mở Messenger gốc để xác nhận.",
      threadEmpty: "Chưa có tin nhắn nào trong cuộc trò chuyện này.",
      threadLoadTimeout:
        "Không thể tải tin nhắn từ Messenger. Cuộc trò chuyện có thể chưa mở hoặc đang bị hộp thoại Messenger che bên dưới.",
      retryLoad: "Thử tải lại",
      openOriginalShort: "Mở Messenger gốc (Alt+G)",
      attachmentClick: "Nhấp để xem tệp đính kèm",
      imageAttachment: "Hình ảnh đính kèm",
      fileAttachment: "Tệp đính kèm",
      quickSettings: "Cài đặt nhanh",
      switchToMessenger: "Mở giao diện Messenger gốc (Alt+G)",
      settingLang: "Ngôn ngữ giao diện Gmail",
      settingStealthAvatar: "Ẩn ảnh đại diện (dùng chữ cái Gmail)",
      settingStealthMedia: "Ẩn ảnh/sticker thành tệp đính kèm",
      settingEnterSend: "Nhấn Enter để gửi nhanh",
      settingWorkSubjects: "Tạo tiêu đề email công việc tự động",
      settingMyEmail: "Địa chỉ email hiển thị của bạn",
      settingTheme: "Giao diện Gmail",
      themeLight: "Sáng (Mặc định)",
      themeDark: "Tối (Dark Mode)",
      askGemini: "Hỏi Gemini",
      badgeNew: "Mới",
      storageFooter: "Đã dùng 6,42 GB trong tổng số 15 GB",
      termsFooter: "Điều khoản · Quyền riêng tư · Chính sách chương trình",
      lastActivity: "Hoạt động gần nhất của tài khoản: 2 phút trước",
      tooltipBack: "Quay lại Hộp thư đến",
      tooltipArchive: "Lưu trữ",
      tooltipSpam: "Báo cáo spam",
      tooltipDelete: "Xóa",
      tooltipRead: "Đánh dấu là đã đọc",
      tooltipUnread: "Đánh dấu là chưa đọc",
      tooltipSnooze: "Tạm ẩn",
      tooltipRefresh: "Làm mới",
      tooltipSettings: "Cài đặt nhanh",
      tooltipAttach: "Đính kèm tệp",
      tooltipDiscard: "Hủy bản nháp",
      sentToast: "Đã gửi thư.",
      sendFailedToast: "Không gửi được tin nhắn. Hãy thử lại hoặc bấm Alt+G để kiểm tra Messenger.",
      uploadFailedToast: "Không thể đính kèm tệp lên Messenger. Hãy thử lại hoặc bấm Alt+G.",
      pastedToast: "Đã đính kèm - nhấn Enter hoặc Gửi.",
      dropHint: "Thả ảnh hoặc tệp vào đây để đính kèm",
      removeAttachment: "Gỡ tệp đính kèm",
      loadingOlder: "Đang tải tin cũ hơn...",
      loadMoreConversations: "Tải thêm hội thoại cũ hơn",
      loadingMoreConversations: "Đang tải thêm hội thoại...",
      syncToast: "Đã đồng bộ hộp thư.",
    },
    en: {
      searchPlaceholder: "Search mail",
      compose: "Compose",
      inbox: "Inbox",
      starred: "Starred",
      snoozed: "Snoozed",
      sent: "Sent",
      drafts: "Drafts",
      purchases: "Purchases",
      more: "More",
      labels: "Labels",
      upgrade: "Upgrade",
      tabPrimary: "Primary",
      tabPromotions: "Promotions",
      tabSocial: "Social",
      tabUpdates: "Updates",
      tabUpdatesSub: "Group notifications & updates",
      me: "me",
      toMe: "to me",
      to: "to",
      reply: "Reply",
      forward: "Forward",
      send: "Send",
      replyPlaceholder: "Write your reply...",
      loadOlder: "Show older messages in thread",
      noConversations: "No conversations in this folder.",
      loadingInbox: "Loading inbox...",
      loadingThread: "Loading message thread...",
      threadBlockedDialog:
        "Messenger is showing a verification prompt underneath (e.g. end-to-end encryption PIN). Open original Messenger to complete it.",
      threadEmpty: "No messages in this conversation yet.",
      threadLoadTimeout:
        "Could not load messages from Messenger. The thread may not be open yet or a Messenger dialog may be blocking it underneath.",
      retryLoad: "Retry",
      openOriginalShort: "Open original Messenger (Alt+G)",
      attachmentClick: "Click to preview attachment",
      imageAttachment: "Image attachment",
      fileAttachment: "File attachment",
      quickSettings: "Quick settings",
      switchToMessenger: "Switch to original Messenger (Alt+G)",
      settingLang: "Gmail interface language",
      settingStealthAvatar: "Hide profile photos (Gmail letter avatars)",
      settingStealthMedia: "Disguise photos/stickers as attachments",
      settingEnterSend: "Press Enter to send immediately",
      settingWorkSubjects: "Generate realistic work email subjects",
      settingMyEmail: "Your display email address",
      settingTheme: "Gmail appearance",
      themeLight: "Light (Default)",
      themeDark: "Dark Mode",
      askGemini: "Ask Gemini",
      badgeNew: "New",
      storageFooter: "6.42 GB of 15 GB used",
      termsFooter: "Terms · Privacy · Program Policies",
      lastActivity: "Last account activity: 2 minutes ago",
      tooltipBack: "Back to Inbox",
      tooltipArchive: "Archive",
      tooltipSpam: "Report spam",
      tooltipDelete: "Delete",
      tooltipRead: "Mark as read",
      tooltipUnread: "Mark as unread",
      tooltipSnooze: "Snooze",
      tooltipRefresh: "Refresh",
      tooltipSettings: "Quick settings",
      tooltipAttach: "Attach files",
      tooltipDiscard: "Discard draft",
      sentToast: "Message sent.",
      sendFailedToast: "Could not send message. Retry or press Alt+G to check Messenger.",
      uploadFailedToast: "Could not attach files to Messenger. Retry or press Alt+G.",
      pastedToast: "Attached - press Enter or click Send.",
      dropHint: "Drop images or files here to attach",
      removeAttachment: "Remove attachment",
      loadingOlder: "Loading older messages...",
      loadMoreConversations: "Load more conversations",
      loadingMoreConversations: "Loading more conversations...",
      syncToast: "Inbox synced.",
    },
  };

  const WORK_SUBJECTS_VI = [
    "Re: Cập nhật tiến độ công việc tuần này",
    "Re: Trao đổi kế hoạch triển khai Q4",
    "Re: Xác nhận lịch họp & tài liệu đính kèm",
    "Re: Phản hồi báo cáo tổng hợp",
    "Re: Đồng bộ yêu cầu dự án mới",
    "Re: Ghi chú cuộc họp sáng nay",
    "Fwd: Tài liệu tham khảo và checklist",
    "Re: Kiểm tra thông tin bàn giao",
    "Re: Đề xuất phương án xử lý nhanh",
    "Re: Lịch trình công tác & phân công",
    "Re: Góp ý bản dự thảo v2",
    "Re: Theo dõi hạng mục ưu tiên",
  ];

  const WORK_SUBJECTS_EN = [
    "Re: Weekly project status update",
    "Re: Q4 implementation plan sync",
    "Re: Meeting confirmation & notes",
    "Re: Feedback on summary report",
    "Re: Aligning on deliverables",
    "Re: Follow-up from this morning's call",
    "Fwd: Reference docs & checklist",
    "Re: Handover review items",
    "Re: Quick update on timeline",
    "Re: Action items & next steps",
    "Re: Draft v2 review comments",
    "Re: Priority items tracking",
  ];

  const AVATAR_COLORS = [
    "#1a73e8",
    "#d93025",
    "#188038",
    "#e37400",
    "#9334e6",
    "#007b83",
    "#c5221f",
    "#1967d2",
    "#b06000",
    "#137333",
    "#7627bb",
    "#0d652d",
  ];

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || "user");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function removeVietnameseDiacritics(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D");
  }

  function nameToEmail(name, domain = "gmail.com") {
    const clean = removeVietnameseDiacritics(name)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .trim()
      .replace(/\s+/g, ".");
    const handle = clean ? clean.slice(0, 26).replace(/\.+$/, "") : "contact";
    return `${handle}@${domain}`;
  }

  function getInitial(name) {
    const trimmed = String(name || "?").trim();
    if (!trimmed) return "?";
    const parts = trimmed.split(/\s+/);
    return (parts[parts.length - 1][0] || trimmed[0] || "?").toUpperCase();
  }

  function getAvatarColor(seed) {
    return AVATAR_COLORS[hashString(seed) % AVATAR_COLORS.length];
  }

  function getSubjectForConversation(
    conv,
    lang = "vi",
    useWorkSubjects = true,
  ) {
    if (!useWorkSubjects) {
      return `Re: ${conv.name || "Conversation"}`;
    }
    const list = lang === "en" ? WORK_SUBJECTS_EN : WORK_SUBJECTS_VI;
    const idx = hashString(conv.id || conv.name) % list.length;
    return list[idx];
  }

  function t(lang, key) {
    const dict = STRINGS[lang] || STRINGS.vi;
    return dict[key] !== undefined ? dict[key] : STRINGS.en[key] || key;
  }

  return {
    STRINGS,
    t,
    nameToEmail,
    getInitial,
    getAvatarColor,
    getSubjectForConversation,
  };
})();
