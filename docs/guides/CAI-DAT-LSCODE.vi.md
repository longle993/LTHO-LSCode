# Cài đặt LSCode WebView trên Windows x64

1. Đóng các cửa sổ LSCode đang chạy và mở bộ cài `LSCode-WebView-Setup-<phiên bản>-win-x64.exe`. Khi tạo gói từ mã nguồn theo hướng dẫn dưới đây, file nằm trong `artifacts/release/`.
2. Chọn thư mục cài đặt rồi bấm **Install**. Mặc định ứng dụng được cài cho tài khoản Windows hiện tại tại `%LOCALAPPDATA%\Programs\LSCode WebView`. Có thể chọn tạo biểu tượng Desktop trong trình cài đặt.
3. Mở **LSCode WebView** từ menu Start, rồi chọn profile dự án hoặc bấm **Đồng bộ** trong **Dự án của bạn** để lấy hồ sơ từ danh mục chuẩn.

Bộ cài đã kèm .NET Desktop Runtime. Nếu máy thiếu Microsoft Edge WebView2 Runtime, bộ cài dùng Evergreen Bootstrapper và cần Internet để tải runtime. Có thể cài **Evergreen Standalone Installer x64** trước nếu máy cài đặt không có Internet. [Tải WebView2 từ Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/#download-section)

Với bản đầu có updater, chạy bộ cài mới một lần sau khi đóng ứng dụng và chọn thư mục cài hiện tại. Từ bản đó, dùng **Cài đặt → Cập nhật**. Hồ sơ dự án và thiết lập nằm tại `%LOCALAPPDATA%\LSCode`. Để gỡ, vào **Settings → Apps → Installed apps → LSCode WebView → Uninstall**. [Luồng cập nhật LSCode](WEBVIEW-RUNNING.vi.md#cập-nhật-lscode)

## Tạo lại bộ cài từ mã nguồn

Chuẩn bị .NET SDK, Node.js, PowerShell 7 và Inno Setup 6. Dùng thư mục publish và thư mục gói mới. Nếu Inno Setup nằm ngoài đường dẫn cài mặc định, truyền đường dẫn `ISCC.exe` qua tham số `-InnoCompiler`. Script tải WebView2 Evergreen Bootstrapper nếu chưa có bản cục bộ và kiểm tra chữ ký Microsoft.

```powershell
./build-webview.ps1 -Test -Publish -Package -Version 1.1.1 -PublishDirectory artifacts/release-publish -PackageDirectory artifacts/release
```

[Tải Inno Setup](https://jrsoftware.org/isdl.php) · [Hướng dẫn build WebView](WEBVIEW-RUNNING.vi.md)
