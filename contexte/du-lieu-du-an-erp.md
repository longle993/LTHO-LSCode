# Dữ liệu dự án ERP

- Project picker gọi `project.standard.sync` để đồng bộ danh mục. Provider lấy kết nối từ `ConnectionStrings.ConnectStrEncrypted` hoặc `ConnectStr` trong `appsettings.json` cạnh EXE. FCode dùng chung thuật toán giải mã cho `ConnectStr` và `Qlcv` với khóa tương thích riêng cho từng giá trị. Xem [cấu hình đồng bộ dự án](../docs/guides/WEBVIEW-RUNNING.vi.md#cấu-hình-đồng-bộ-dự-án) và [lịch sử dùng resource nhúng](../docs/history/SELF-CONTAINED-PROJECT-CATALOG-AND-TEMPLATE-STUDIO.vi.md).
- Import/export XML dùng file picker và xử lý ở .NET.
- Catalog dự án được lưu bằng DPAPI theo tài khoản Windows. `LSCODE_DATA_HOME` cho phép tách dữ liệu khi thử nghiệm. Xem [dữ liệu và khả năng quay lại bản cũ](../docs/guides/WEBVIEW-RUNNING.vi.md#dữ-liệu-cũ-và-rollback).
- Cây menu đọc mã cây `wmenu_id` và quan hệ cha `wmenu_id0`; mã command có trường riêng. Quy tắc dựng ba cấp theo FSD Studio nằm trong [ProjectDiscovery](../src/LSCode.Core/ProjectDiscovery.cs). Xem [chỉnh sửa menu](../docs/guides/ERP-MENU-EDITOR.vi.md).
