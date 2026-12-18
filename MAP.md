# Bản đồ LSCode

| Đường dẫn | Nội dung và nơi lưu |
| --- | --- |
| [scripts/zcUpdate.cs](scripts/zcUpdate.cs) | Bộ cập nhật LSCode từ main, chạy ngoài thư mục cài đặt. |
| [README.md](README.md) | Giới thiệu dự án, cách chạy và các điểm vào tài liệu. |
| [AGENTS.md](AGENTS.md) | Thông tin người dùng và quy tắc làm việc. Đọc cùng bản đồ trước khi trả lời ở đầu hội thoại. |
| [SPEC.md](SPEC.md), [PLAN.md](PLAN.md) | Mục tiêu, tiêu chí nghiệm thu và các bước thực hiện. |
| [contexte/](contexte/) | Kiến thức lâu dài theo chủ đề. Xem [kiến trúc](contexte/kien-truc.md), [dữ liệu dự án ERP](contexte/du-lieu-du-an-erp.md) và [quy ước tài liệu](contexte/to-chuc-tai-lieu.md). |
| [contexte/tich-hop-codex.md](contexte/tich-hop-codex.md) | Quyết định xác thực ChatGPT, luồng Codex CLI, sandbox và phạm vi tích hợp AI trong LSCode. |
| [contexte/do-phan-hoi-hai-phien-webview.md](contexte/do-phan-hoi-hai-phien-webview.md) | Điều tra giật và treo khi chạy hai phiên WebView, kết quả đo Windows và thứ tự kiểm chứng các phương án sửa. |
| [contexte/thiet-ke-cai-dat-webview.md](contexte/thiet-ke-cai-dat-webview.md) | Tham chiếu bố cục, đối chiếu Cài đặt hiện tại và hướng thiết kế WebView. |
| [docs/](docs/README.md) | Chỉ mục từng tài liệu trong guides, architecture, specifications và history. |
| [sources/](sources/README.md) | Đầu vào, khảo sát Fcode và tài liệu gốc Dynamic Template Studio. |
| [livrables/](livrables/README.md) | Sản phẩm bàn giao được duy trì cùng repo. |
| [src/](src/) | Mã Web, host Desktop, Contracts, Domain, Application, Infrastructure, Core, Shell, TraceHost và Dynamic Template Studio. Tra điểm vào theo [bản đồ kiến trúc](contexte/kien-truc.md). |
| [editorLoader.ts](src/LSCode.Web/src/editorLoader.ts) | Nạp Monaco khi mở editor và đọc nội dung văn bản từ tài liệu khi Monaco chưa được nạp. |
| [SqlDefinitionTool.tsx](src/LSCode.Web/src/features/SqlDefinitionTool.tsx) | Tab Decrypt SQL. Xem [luồng đọc metadata và tệp gốc](contexte/kien-truc.md#decrypt-sql). |
| [viewsrcsnippet.xml](src/LSCode.Shell/Assets/viewsrcsnippet.xml) | Danh mục gợi ý và snippet JavaScript đi kèm cho View XML. |
| [RecoverySnapshot.cs](src/LSCode.Infrastructure/RecoverySnapshot.cs) | Ghi bản nháp theo phiên WebView và nhận lại snapshot sau khi phiên sở hữu dừng. |
| [Tiện ích FAST](src/LSCode.BrowserExtension/) | Popup quản lý hệ thống, manifest Chromium/Firefox và luồng đăng nhập. Kiểm tra trên Chromium qua [test-browser-extension.mjs](scripts/test-browser-extension.mjs). |
| [SqlTraceStream.cs](src/LSCode.Infrastructure/SqlTraceStream.cs) | Bộ thu SQL Trace tích hợp cho Profiler khi thiếu SSMS. |
| [ControllerSourceDiscovery.cs](src/LSCode.Infrastructure/ControllerSourceDiscovery.cs) | Tìm source ERP theo hai đợt, giữ chỉ mục theo phiên và xác định mẫu in khai báo trong XML báo cáo. |
| [CopyControllerFilesDialog.tsx](src/LSCode.Web/src/features/CopyControllerFilesDialog.tsx) | Xem trước đích và kết quả sao chép các file đã chọn trong cây controller. |
| [tests/](tests/) | Hai console runner .NET cho Core và WebView, cùng phạm vi tích hợp SQL được mô tả ở hướng dẫn WebView. |
| [scripts/](scripts/) | Preview WebView, kiểm tra tương tác và đóng gói Inno Setup. Các entry point build và dọn ở gốc repo. |
| [samples/](samples/) · [assets/](assets/) | Dữ liệu demo và tài nguyên phân phối. |
| `artifacts/` | Đầu ra build, publish, bộ cài, cache và báo cáo kiểm thử. Thư mục sinh tự động, được Git bỏ qua. |
| [.codex/](.codex/) | Hai tệp JSON khởi tạo cho thiết lập chung và thiết lập riêng. Các thư mục `rules/`, `skills/`, `workflows/` và `output-styles/` có `.gitkeep` để lưu cấu trúc trong Git. |

Triển khai mới: [tối ưu menu và tích hợp Mobile](docs/specifications/ERP-MENU-PERFORMANCE-MOBILE.vi.md); kiến thức và phạm vi kiểm chứng lưu cùng [kiến trúc](contexte/kien-truc.md#tải-menu-erp-và-mobile).

[Tạo danh mục ERP](docs/specifications/CATALOG-TABLE-DESIGNER.vi.md) liên kết khảo sát Create List trong [tư liệu nguồn](sources/README.md#khảo-sát-fcode) với [CatalogSourceTool](src/LSCode.Web/src/features/CatalogSourceTool.tsx) và [CatalogSourceGenerator](src/LSCode.Infrastructure/CatalogSourceGenerator.cs).

[Phân loại nút và tùy chỉnh màu](docs/specifications/BUTTON-THEME.vi.md) ghi quy tắc dùng nút và lộ trình áp dụng theme WebView/WPF.

[Hiệu ứng nền màn chào và khởi động](contexte/kien-truc.md#hiệu-ứng-nền-màn-chào-và-khởi-động) liên kết cách vẽ trường hạt ở WebView và cửa sổ Windows.

[Trang trí Giáng sinh](src/LSCode.Web/src/features/ChristmasDecor.tsx), [CSS](src/LSCode.Web/src/features/christmasDecor.css) và [đường viền](src/LSCode.Web/src/features/christmasElementOutlines.json) bố trí các phần tách từ [tranh Giáng sinh](assets/christmas-illustration.png) và [tranh làng tuyết](assets/christmas-village.png) do người dùng cung cấp.

[Cấu hình đồng bộ dự án](docs/guides/WEBVIEW-RUNNING.vi.md#cấu-hình-đồng-bộ-dự-án) và [cấu hình QLYC](docs/guides/WEBVIEW-RUNNING.vi.md#cấu-hình-qlyc) dùng [appsettings.json](src/LSCode.Desktop/appsettings.json) của dự án Desktop và bộ đọc chung [AppConnectionSettings](src/LSCode.Infrastructure/AppConnectionSettings.cs).

[Cập nhật LSCode](docs/guides/WEBVIEW-RUNNING.vi.md#cập-nhật-lscode) liên kết [workflow phát hành Windows](.github/workflows/release.yml), [bộ đọc GitHub Releases](src/LSCode.Infrastructure/UpdateReleaseClient.cs), [điều phối cập nhật trên Desktop](src/LSCode.Desktop/DesktopUpdate.cs) và [kiểm thử hồi quy cập nhật](scripts/test-lscode-update.ps1).

[IntelliSense XML theo FcodeViewer](contexte/kien-truc.md#intellisense-xml-theo-fcodeviewer) liên kết khảo sát nguồn với [bộ phân tích ngữ cảnh](src/LSCode.Core/FastXmlCompletion.cs), [bộ nạp danh mục](src/LSCode.Infrastructure/FastEditorCompletion.cs) và danh mục dự phòng [XML](src/LSCode.Shell/Assets/htmlsnippet.xml), [CSS](src/LSCode.Shell/Assets/csssnippet.xml).
