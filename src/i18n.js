/* Mess2Mail — Localization (Tiếng Việt & English) + Realistic Email Formatters */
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
      newMessage: "Thư mới",
      recipients: "Người nhận",
      subject: "Chủ đề",
      loadOlder: "Hiển thị các thư cũ hơn trong chuỗi",
      noConversations: "Không có thư nào trong mục này.",
      loadingInbox: "Đang tải hộp thư đến...",
      loadingThread: "Đang tải nội dung thư...",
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
      settingLeftRail: "Hiện thanh Mail / Chat / Meet bên trái",
      railMail: "Thư",
      railChat: "Chat",
      railMeet: "Meet",
      askGemini: "Hỏi Gemini",
      summarizeEmail: "Tóm tắt email này",
      geminiTitle: "Gemini trong Gmail",
      geminiIntro: "Tóm tắt nhanh các thư gần đây trong hộp thư của bạn:",
      geminiThreadLabel: "Tóm tắt chuỗi thư",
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
      syncToast: "Đã đồng bộ hộp thư.",
      pickContactFirst: "Vui lòng chọn người nhận từ danh sách."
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
      newMessage: "New Message",
      recipients: "Recipients",
      subject: "Subject",
      loadOlder: "Show older messages in thread",
      noConversations: "No conversations in this folder.",
      loadingInbox: "Loading inbox...",
      loadingThread: "Loading message thread...",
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
      settingLeftRail: "Show left Mail / Chat / Meet rail",
      railMail: "Mail",
      railChat: "Chat",
      railMeet: "Meet",
      askGemini: "Ask Gemini",
      summarizeEmail: "Summarize this email",
      geminiTitle: "Gemini in Gmail",
      geminiIntro: "Quick overview of your recent inbox threads:",
      geminiThreadLabel: "Thread summary",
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
      syncToast: "Inbox synced.",
      pickContactFirst: "Please choose a recipient from your contacts."
    }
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
    "Re: Theo dõi hạng mục ưu tiên"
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
    "Re: Priority items tracking"
  ];

  const AVATAR_COLORS = [
    "#1a73e8", "#d93025", "#188038", "#e37400",
    "#9334e6", "#007b83", "#c5221f", "#1967d2",
    "#b06000", "#137333", "#7627bb", "#0d652d"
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
    const handle = clean ? clean.slice(0, 26) : "contact";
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

  function getSubjectForConversation(conv, lang = "vi", useWorkSubjects = true) {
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
    getSubjectForConversation
  };
})();
