# Mess2Mail — Biến Messenger thành Gmail 100%

Chrome Extension (Manifest V3) giúp biến toàn bộ giao diện **Facebook Messenger** (`messenger.com` và `facebook.com/messages`) thành giao diện **Gmail Material 3** giống thật 100% — từ logo, thanh tìm kiếm, hộp thư đến, luồng email, khung trả lời, cho đến tiêu đề tab và icon trình duyệt.

## Tính năng nổi bật

- **Giao diện Gmail 100% chuẩn Material 3 (Sáng & Tối)**: Thanh tìm kiếm bo tròn `#e9eef6`, nút **Soạn thư** `#c2e7ff`, danh sách thư mục (Hộp thư đến, Có gắn dấu sao, Đã tạm ẩn, Đã gửi, Thư nháp, Đơn hàng), 4 tab Chính / Quảng cáo / Mạng xã hội / Nội dung cập nhật, thanh ứng dụng Google bên phải (Calendar, Keep, Tasks, Contacts).
- **Ngụy trang Tab trình duyệt & chống nháy màn hình (Anti-Flash)**:
  - Đổi tên tab thành `Hộp thư đến (N) - yourname@gmail.com - Gmail` và đổi favicon thành biểu tượng chữ M của Gmail.
  - Che ngay từ lúc trang bắt đầu tải (`document_start`) bằng màn hình chờ của Gmail — không bao giờ bị lộ logo Messenger.
- **Nhắn tin & đồng bộ thời gian thực**:
  - Đọc tin nhắn, tìm kiếm hội thoại, chuyển hội thoại, trả lời tin nhắn, đính kèm file/ảnh và tải tin nhắn cũ đều đồng bộ trực tiếp với Messenger chạy ngầm bên dưới.
  - Tự động gộp các tin nhắn liên tiếp cùng người gửi thành từng khối email trong luồng thư Gmail.
- **Chế độ ẩn danh tối đa (Stealth Mode)**:
  - **Ẩn ảnh đại diện**: Thay avatar Facebook bằng hình tròn chữ cái chuẩn Gmail.
  - **Ẩn ảnh/sticker/video**: Hiển thị thành thẻ tệp đính kèm (`IMG_1005.jpg · Nhấp để xem tệp đính kèm`), chỉ hiện ảnh khi bạn chủ động click.
  - **Tiêu đề email công việc tự động**: Ví dụ `Re: Cập nhật tiến độ công việc tuần này`.
- **Phím tắt chuyển đổi nhanh (`Alt + G`)**: Chuyển qua lại tức thì giữa giao diện Gmail và Messenger gốc bất cứ lúc nào.
- **Song ngữ Tiếng Việt & English**: Chuyển đổi trong Popup của extension hoặc ngay trong panel **Cài đặt nhanh** (biểu tượng bánh răng của Gmail).

## Cách cài đặt vào Google Chrome

1. Mở Chrome và truy cập địa chỉ: `chrome://extensions/`
2. Bật công tắc **Chế độ dành cho nhà phát triển (Developer mode)** ở góc trên bên phải.
3. Nhấn nút **Tải tiện ích đã giải nén (Load unpacked)**.
4. Chọn thư mục dự án này (`mess2mail`).
5. Truy cập `https://www.messenger.com` hoặc `https://www.facebook.com/messages` để trải nghiệm ngay!

## Xem trước nhanh (không cần đăng nhập)

Bạn có thể mở trực tiếp file `preview.html` bằng Chrome để test giao diện Gmail 100%, gửi thử tin nhắn, xem ảnh đính kèm và thử phím tắt `Alt + G`.
