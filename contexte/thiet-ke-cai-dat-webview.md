# Thiết kế Cài đặt WebView

Ảnh người dùng cung cấp ngày 16/12/2026 là tham chiếu cho cách chia vùng điều hướng, nội dung và thao tác lưu. Giao diện đề xuất dùng bố cục, biểu tượng, nhãn, bộ màu và hình xem trước của LSCode. Ví dụ minh họa dùng nội dung giả lập của IDE.

## Hiện trạng đã đối chiếu

- `SettingsDialog` là hộp thoại HTML dùng ba nhóm **Giao diện**, **Lối tắt bên trái** và **Phím tắt**. Nhóm Giao diện đang chứa cả cập nhật, editor và công cụ SQL. Cửa sổ dùng một bản nháp, chỉ ghi khi lưu. [SettingsDialog](../src/LSCode.Web/src/features/SettingsDialog.tsx)
- `App` mở Cài đặt từ workbench và có điểm vào trực tiếp Phím tắt từ bảng lệnh. Lưu qua `settings.save`, sau đó áp dụng cấu hình cho workbench. Quy trình cập nhật chỉ kiểm tra phát hành sau khi bấm **Cập nhật** và dùng luồng xác nhận tài liệu chưa lưu trước khi khởi động lại. [Điểm vào và callback](../src/LSCode.Web/src/App.tsx#L4318), [tiêu chí cập nhật](../SPEC.md#cập-nhật-lscode-từ-github-releases)

## Hướng thiết kế đã chốt

| Mục | Nội dung |
| --- | --- |
| Giao diện | Thẻ xem trước Sáng, Tối, Tương phản cao và Giáng sinh. Mỗi thẻ minh họa sidebar, editor và thanh trạng thái của LSCode. Đặt màu nhấn và Hiệu ứng hạt ngay bên dưới. Đưa màu nút vào phần mở rộng có xem trước. |
| Trình soạn thảo | Cỡ chữ Không gian dự án, cỡ chữ editor và độ nhạy cuộn. |
| Lối tắt bên trái | Bật/tắt và sắp thứ tự lệnh bằng nút có thể dùng bàn phím. |
| Phím tắt | Giữ tìm kiếm, phân nhóm, hai tổ hợp phím, kiểm tra trùng và đặt lại. |
| SQL và công cụ | Đường dẫn Crystal Reports và Profiler, Debug SQL và mức đọc chưa commit. |
| Cập nhật | Phiên bản đang dùng, kiểm tra theo yêu cầu, trạng thái tải và xác nhận cài đặt. |

Giữ hộp thoại hiện tại. Ở cửa sổ rộng, đặt điều hướng dọc bên trái, tiêu đề mục và nội dung bên phải, thanh thao tác ở cuối. Ở cửa sổ hẹp, thu điều hướng thành bộ chọn mục có nhãn và xếp các thẻ preview theo chiều dọc. Khi cuộn, thanh thao tác chừa đủ khoảng cho phần tử đang nhận focus. Thẻ theme dùng nút chọn nhóm, thể hiện trạng thái bằng nhãn, dấu chọn và viền. Preview là hình tĩnh dựng từ token đã có, dùng font hiện tại của LSCode và không dựng thêm phiên Monaco hay chạy hiệu ứng nền. Chọn theme chỉ đổi preview trong Cài đặt. Nút **Lưu thay đổi** áp dụng cho IDE. Hủy, Esc hoặc nút đóng hỏi trước nếu có bản nháp.

UI/UX Pro Max trả về **Minimalism & Swiss Style** và hướng **App Shell** cho công cụ ERP desktop. Áp dụng phân cấp rõ, bề mặt trung tính, viền mảnh, tương phản và tương tác bàn phím. Dùng khuyến nghị tránh che focus để thiết kế thanh thao tác cuối trang. Ưu tiên token và typography hiện có của LSCode để giữ đồng bộ với bốn theme. Bộ máy hiện tại là React 18 và CSS trong WebView2.

Xem [mục tiêu và tiêu chí](../SPEC.md#thiết-kế-lại-cài-đặt-webview) và [kế hoạch từng phiên](../PLAN.md#thiết-kế-lại-cài-đặt-webview).

## Kiểm chứng bản staging ngày 16/12/2026

- Kiểm tra bằng fixture: 17 ca trực tiếp cho Cài đặt và 39 ca liên quan đến cập nhật, phím tắt, theme Giáng sinh và tốc độ cuộn. Thử mở bằng bàn phím, Esc trong ô ghi phím, yêu cầu đóng cửa sổ, lưu lỗi rồi thử lại, chọn `PROFILER.EXE` và bố cục tại 480 px và 375 px. Bộ mở tab Profiler riêng dừng ở kiểm tra đầu tiên với cùng lỗi trên bản trước. Thao tác chọn executable trong Cài đặt được xác nhận riêng.
- Trên cùng máy, dùng Playwright và 20 lượt đã làm nóng. P95 từ thao tác mở đến phần Giao diện sẵn sàng là 12,0 ms trước và 22,4 ms sau. P95 đổi sang Phím tắt là 13,5 ms trước và 28,9 ms sau. Cả hai nằm trong ngưỡng tăng tối đa 50 ms đã đề xuất cho lần đo này. Bản mới giữ thanh thao tác trong khung ở 1440×920, 1024×768, 480×480 và 375×700. Báo cáo và ảnh nằm ở `artifacts/diagnostics/settings-webview-baseline/`.
- Review độc lập xác nhận các thay đổi về thoát, bản nháp và focus. Build đạt 227 kiểm tra WebView .NET, 169 kiểm tra Core và smoke trực tiếp trên EXE staging. Bản publish giữ nguyên nội dung cấu hình kết nối tại máy.
- Bản sao EXE staging dùng profile mẫu trong WebView2 thật với hệ số vẽ 1 và 1,5. Viewport WebView tương ứng 1440×920 và 960×614 CSS px. Nội dung không tràn ngang, nút lưu nằm trong khung, chọn chủ đề giữ giao diện IDE hiện tại đến khi lưu và mở lại Cài đặt hiển thị chủ đề đã lưu. Chạy với cờ hệ số vẽ của WebView2 để không thay đổi thiết lập hiển thị Windows.
