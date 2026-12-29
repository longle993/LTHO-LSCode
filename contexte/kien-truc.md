# Kiến trúc LSCode

## Tiện ích FAST 1.2.0

Popup LSCode quản lý hồ sơ theo hệ thống, với Web Host 2 chính, Web Host 1 tùy chọn và chế độ tự bấm Nhận hoặc chỉ điền. Mật khẩu popup chỉ giữ trong phiên trình duyệt. Bản Windows đưa tài khoản mặc định từ kho DPAPI vào vé loopback dùng một lần, kèm hai địa chỉ đăng nhập đã cấu hình. Extension so khớp host và đường dẫn, sau đó gắn yêu cầu điền với đúng tab.

Content script lấy nét trường mật khẩu sau khi điền username để FAST tải Đơn vị. Lệnh Nhận chạy một lần sau khi danh sách ổn định và có đơn vị phù hợp. Khi hết thời gian chờ, form vẫn cho người dùng hoàn tất thủ công.

Kiểm chứng ngày 14/12/2026 gồm các luồng quản lý hồ sơ và đăng nhập trên Chromium với fixture FAST, 194 kiểm tra WebView và smoke test bản Windows. Gói Firefox dùng chung mã JavaScript và có manifest riêng.

Bản 1.2.1 xét thêm luồng Fast Accounting. Mã form ghi lại giá trị tên lúc nhận focus và chỉ tải Đơn vị khi tên thay đổi lúc rời ô. Nếu tên đã có sẵn nhưng Đơn vị trống, extension đợi Công ty và nhập lại tên để kích hoạt đúng sự kiện. Mật khẩu được điền trong lúc đợi Đơn vị; nút Nhận chỉ được gọi khi form và lựa chọn Đơn vị đã sẵn sàng.

Bản 1.2.2 xử lý nhấp trái trực tiếp ở `action.onClicked`. Tab có tài khoản trong phiên đi qua bước xóa cookie, cấp thông tin dùng một lần và tải lại trang đăng nhập. Popup chỉ mở để nhập tài khoản còn thiếu hoặc quản lý qua Cài đặt. Luồng mở hồ sơ từ danh sách vẫn áp dụng chế độ tự đăng nhập hoặc chỉ điền đã lưu.

Bản 1.2.3 nhận diện thông báo đóng phiên cũ trong lớp phủ riêng của Fast Accounting và trong vùng cảnh báo của các form trước. Chỉ bấm Có khi nội dung đúng với cảnh báo phiên đăng nhập và thông tin trên form vẫn khớp với lần đăng nhập vừa gửi.

Cây nguồn ERP gọi `workspace.deleteFile` sau xác nhận đường dẫn. Bridge chỉ xóa một file và giao diện bỏ file, kết quả tìm kiếm và chẩn đoán tương ứng sau khi xóa thành công. File đang mở cần được đóng trước để bảo vệ nội dung chỉnh sửa.

Xuất kết quả SQL thêm ký tự BOM ở đầu nội dung CSV trước khi gửi qua `text.export`. Workspace ghi UTF-8; dấu BOM giúp Excel nhận diện mã hóa khi mở file.

Phím tắt dùng mã lệnh làm khóa trong `shortcuts.dat` dưới thư mục dữ liệu LSCode. Windows DPAPI bảo vệ file theo tài khoản hiện tại. Khi chưa có file riêng, ứng dụng đọc phím tắt cũ từ `settings.json` rồi chuyển sang file mới khi lưu. Cập nhật ứng dụng giữ được cấu hình nếu giữ thư mục này và tài khoản Windows.

Provider Monaco kích hoạt gợi ý SQL khi gõ `@` hoặc `#` và lấy ký hiệu từ buffer hiện tại. Với tiền tố này, request bỏ qua tra metadata database. Core nhận diện tham số procedure và loại bỏ chuỗi SQL, chú thích trước khi tìm khai báo cục bộ. Fixture Core kiểm tra tham số và bảng tạm trong `ALTER PROC`.

| Điểm vào | Trách nhiệm |
| --- | --- |
| [LSCode.Web](../src/LSCode.Web/) | React/TypeScript, Monaco và component theo tính năng trong `src/features`. |
| [Desktop/StudioWindow.cs](../src/LSCode.Desktop/StudioWindow.cs) | Host WPF/WebView2, bridge, vòng đời cửa sổ và nhận file kéo thả từ Windows Explorer. |
| [Contracts](../src/LSCode.Contracts/) | Giao thức thông điệp qua bridge. |
| [Application](../src/LSCode.Application/) | Lệnh MediatR, handler và các interface ứng dụng. |
| [Domain](../src/LSCode.Domain/) | Kiểu và quy tắc domain. |
| [Infrastructure](../src/LSCode.Infrastructure/) | File, SQL, catalog, Source Collection, Advance Note và adapter Template Studio. Tái sử dụng Core và một số source qua Compile Link. |
| [Core](../src/LSCode.Core/), [Shell](../src/LSCode.Shell/), [TraceHost](../src/LSCode.TraceHost/) | Logic dùng chung, ứng dụng WPF trước WebView và tiến trình Trace. |
| [DynamicTemplateStudio.Core](../src/DynamicTemplateStudio.Core/), [DynamicTemplateStudio.Infrastructure](../src/DynamicTemplateStudio.Infrastructure/) | Model, validation, mapping và persistence của Studio, được build trong repo. |

Từ 27/11/2026, `sourceCollection.versions` giữ thêm mã phân hệ/sản phẩm của phiên bản. Catalog dùng trực tiếp `Entry.Group`; đường dẫn dự án nằm dưới `SourceCollection` lấy folder mẹ kế tiếp làm phân hệ, còn nguồn ngoài cấu trúc này vào nhóm **Khác**. Dropdown Source Collection sắp phân hệ theo tên, để **Khác** ở cuối, rồi sắp phiên bản giảm dần bằng so sánh số tự nhiên. `Select` dùng ARIA tree khi bật `treeGroups`: phân hệ là nút cha in đậm/có nền và mũi tên đóng/mở, phiên bản là treeitem con thụt vào; nhánh chứa lựa chọn hiện tại tự mở. Ô tìm khớp cả tên phân hệ và tự mở nhánh khớp. Popover phiên bản yêu cầu rộng 420 px nhưng vẫn co theo viewport. `SourceVersionCatalog` và giao diện đều loại phòng vệ folder con bắt đầu bằng `ZZZ`, nên dữ liệu hướng dẫn cũ trong JSON cũng không xuất hiện. Các phân hệ đồng bộ gồm FAP, FastFE, FAW, FBFE, FBO-FBI, FE_TT78, HDDV, QLTB và HRM. Phạm vi kiểm chứng ngày 27/11/2026 gồm 120 WebView checks, TypeScript/Vite production build và 9 kiểm tra Chrome chuyên biệt bằng fixture phân hệ/phiên bản giả; chưa đồng bộ lại toàn bộ thư mục mạng thực tế.

Chi tiết luồng request ở [Clean Architecture và MediatR](../docs/architecture/CLEAN-ARCHITECTURE-MEDIATR.vi.md).

## Nạp theo thao tác khi khởi động

Từ 12/12/2026, màn chọn dự án nạp [Startup](../src/LSCode.Web/src/Startup.tsx). Workspace được nhập khi người dùng đi tiếp. [Editor loader](../src/LSCode.Web/src/editorLoader.ts) giữ luồng đọc tài liệu bằng text gốc cho đến khi tab file cần Monaco. App chỉ gọi `project.targets` khi một thao tác cần SQL và dùng chung yêu cầu đó. Menu Web và Mobile chỉ tải cây đang chọn. DB Object gọi trực tiếp App khi mở tab DB và dùng cache trang hiện có cho những lần sau.

Fixture Playwright kiểm tra tài nguyên thực tải và các yêu cầu bridge của bản production. WebView2 vẫn khởi tạo tiến trình hệ thống để hiển thị giao diện ngay từ màn chọn dự án.

## Hiệu ứng nền màn chào và khởi động

[WelcomeFlow](../src/LSCode.Web/src/features/WelcomeFlow.tsx) dùng Canvas 2D để biến dạng các hạt theo những vị trí chuột gần đây. Vòng vẽ chỉ chạy khi còn vệt chuyển động. Lớp hạt nằm trong màn chào, dưới nút thao tác, và dùng màu nhấn của theme WebView. Chế độ giảm chuyển động giữ trường hạt đứng yên. Theme tương phản cao ẩn lớp hạt.

[StartupFlow](../src/LSCode.Desktop/StartupFlow.cs) vẽ hiệu ứng lên màn khởi động WPF trước khi WebView2 sẵn sàng. Màn tải React dùng lại Canvas. Hai bộ vẽ nội suy theo thời gian giữa các khung hình và trộn dần ảnh hưởng của những vị trí chuột gần nhau. WPF dừng vòng vẽ khi lớp phủ được đóng hoặc chuyển động kết thúc.

`StudioSettings.ParticleEffectsEnabled` mặc định bật với cấu hình cũ. Màn khởi động WPF đọc giá trị đã lưu khi tạo cửa sổ. WebView áp dụng giá trị cho màn chào sau khi lưu và cho màn tải editor khi đã có dữ liệu bootstrap.

## Tốc độ cuộn editor WebView

`StudioSettings.EditorMouseWheelScrollSensitivity` lưu hệ số cuộn trong thiết lập người dùng, mặc định 1. Cài đặt WebView truyền hệ số qua cả hai chỗ dùng `CodeEditor` trong `App.tsx`. Monaco nhận `mouseWheelScrollSensitivity` khi khởi tạo và nhận hệ số mới qua `updateOptions` sau khi lưu. Cơ chế này dùng xử lý con lăn của Monaco và giữ Ctrl + con lăn để đổi cỡ chữ.

Kiểm chứng ngày 03/12/2026: bộ kiểm thử .NET WebView xác nhận mặc định cho cấu hình cũ, lưu và đọc lại mức 1,5×, và đưa hệ số ngoài danh sách về 1×. Playwright với dữ liệu mẫu đo quãng cuộn dọc ở cả hai khung editor chia đôi, kiểm tra hủy và lưu thiết lập, Ctrl + con lăn và bố cục ở 375 px. Bộ kiểm thử hồi quy F12 hiện có qua 15 kiểm tra. Luồng cuộn ngang của Monaco và luồng truyền hệ số đến cửa sổ xem nhanh entity được đối chiếu trong mã nguồn.

## Toolbar editor WebView

Từ 22/11/2026, `table.view` phân trang bằng OFFSET/FETCH và giữ snapshot của trang đang xem theo scope. Trên SQL Server 2008, reader đọc tuần tự và bỏ qua các dòng của trang trước. Khi SELECT chỉ gồm các cột và ORDER BY để trống, LSCode ưu tiên khóa chính hoặc chỉ mục duy nhất không lọc. Mỗi trang có tối đa 200 dòng và giới hạn dung lượng ước tính trước khi gửi qua bridge. Lưới React chỉ dựng hàng gần vùng cuộn. Thanh Tìm kiếm gửi `workspace.search` với `firstPerFile` sau 250 ms, hủy request cũ và nhận vị trí khớp đầu tiên của từng tệp.

Generate Update (tên cũ: Advance Note) được mô tả trong [đặc tả và hướng dẫn](../docs/guides/ADVANCE-NOTE.vi.md). Infrastructure hiện sao chép source theo đường dẫn tương đối và xuất script App/Sys UTF-16. SQL Object lưu tên object rồi đọc metadata của target App/Sys để sinh DROP + CREATE cho table/store/function; UI đọc `sys.procedures` của target đang chọn để thêm store nhanh. SQL Data lưu `bảng: WHERE`, đọc các dòng phù hợp và dùng metadata bảng để sinh INSERT; Ctrl+D ở Table Tool đưa khóa này vào yêu cầu đang chọn. Mỗi gói có `Update-info.txt` UTF-8 BOM ghi máy tạo, thời điểm và tiêu đề yêu cầu. Nội dung SQL thô của XML cũ vẫn được xuất theo chế độ tương thích. ID bridge `advance-note` và phần tử XML `advanceNotes` được giữ để không làm mất dữ liệu cũ.

Từ 19/11/2026, tab Bảng làm mới cache danh mục theo target sau khi tab SQL chạy xong hoặc Thiết kế danh mục lưu thành công. Việc cập nhật tên bảng trên tab giữ nguyên phiên đọc theo `scope`. Chỉ lệnh `table.insertScript` trong màn Cấu trúc và dữ liệu dùng định dạng ngày rút gọn theo kiểu cột. Generate Update dùng giá trị ISO đầy đủ để giữ độ chính xác khi triển khai.

Từ 01/12/2026, tab **Cấu trúc và dữ liệu** mở trong lúc tìm kết nối dự án có thể giữ một yêu cầu đọc. Khi App sẵn sàng, tên bảng đã xác định đi thẳng vào `table.view`. Danh mục đầy đủ vẫn tải để gợi ý, còn dữ liệu và metadata không cần đợi danh mục. Tên trần mặc định thuộc `dbo`. `TableInspection.ReadPageAsync` dùng cùng một kết nối để tìm khóa sắp xếp mặc định và đọc trang. Luồng phân trang vẫn chọn cú pháp theo phiên bản SQL Server.

`sql.execute` làm mất hiệu lực catalog IntelliSense của kết nối vừa chạy sau khi batch kết thúc. Lượt gợi ý kế tiếp tải schema lại khi cần. Việc kết thúc do lỗi hoặc hủy cũng làm mất hiệu lực vì batch trước có thể đã ghi thành công. Thao tác xóa cột qua Table Tool làm mất hiệu lực cùng catalog. Đổi schema từ công cụ ngoài vẫn dùng lệnh làm mới để nạp lại.

React nhận thao tác drop và gửi các `File` qua `postMessageWithAdditionalObjects`; host đọc đường dẫn tuyệt đối từ `CoreWebView2File.Path`, chỉ nhận file đang tồn tại, giới hạn 100 file mỗi lượt rồi phát sự kiện `files.dropped`. React dùng lại `document.open`, vì vậy kiểm tra tab trùng, encoding và lịch sử mở file không có luồng thứ hai.

Toolbar editor chỉ dành chỗ cho thao tác theo tài liệu đang mở. Advance Note và SQL Watch vẫn được mở từ thanh lối tắt hoặc bảng lệnh, sau đó xuất hiện dưới dạng tab công cụ; không lặp lại thành nút chữ trên toolbar. Khi cửa sổ hẹp, ô tìm trong file và ô chọn database được phép co theo chiều ngang, còn nút Chạy và các nút icon giữ kích thước để nhãn không bị bẻ thành từng ký tự.

Từ 26/11/2026, `App.run` chuẩn hóa kết quả `sql.execute` ở lớp trình bày: nếu không có bảng và không có thông báo server, bổ sung **Các lệnh đã được thực hiện thành công.**; mọi thông báo thật vẫn được giữ. Lần chạy không có bảng tự chọn tab Thông báo, còn SELECT có bảng tiếp tục ở tab Kết quả. Fixture dùng `ALTER PROCEDURE dbo.StoreFixture` và không chứa dữ liệu khách hàng. Phạm vi kiểm chứng: TypeScript/Vite production build đạt và Chrome fixture riêng đạt 5 kiểm tra.

Cùng ngày, diagnostic Monaco giữ thêm `owner` của marker. Banner trong `editor-group` chỉ đọc lỗi có owner `xml`; marker `sql` vẫn tạo gạch lỗi và danh sách **Vấn đề** nhưng không đi lên banner. Khi `sql.execute` thất bại, `App.run` tạo một `QueryResult` lỗi theo document, lưu vào `resultsByTab`, tự chọn **Thông báo** và không ghi vào lỗi toàn cục `WorkbenchNotice`. Vì vậy đổi tab rồi quay lại vẫn thấy đúng lỗi SQL, còn banner trên chỉ phục vụ lỗi XML/DTD như entity chưa khai báo. Phạm vi kiểm chứng: TypeScript/Vite production build đạt; Chrome `--sql-error-routing-regression` đạt 6 kiểm tra, `--sql-success-message-regression` đạt 5, `--controller-diagnostics-regression` đạt 7 và `--menu-regression` đạt 13; fixture không chứa dữ liệu khách hàng.

Thời gian query được theo dõi ở React theo từng tab: đồng hồ `performance.now()` cập nhật UI mỗi 100 ms trong lúc request chạy; kết quả thành công thay bằng `QueryResult.durationMs` từ Infrastructure, còn lỗi/hủy lưu thời gian đã trôi qua. Bản đồ thời gian tách theo document ID để đổi tab không hiển thị nhầm. Khung `.studio` dùng token `--window-border` riêng cho từng theme để tạo viền 1 px bên trong cửa sổ WPF không chrome.

Table Tool chỉ còn một bề mặt dữ liệu. `TableDataGrid` dùng chung token và ngôn ngữ tương tác với lưới kết quả SQL: kéo chọn vùng, chọn dòng/cột/toàn bảng, sao chép TSV và sửa ô trực tiếp; thao tác ghi vẫn đi qua `table.write`, metadata khóa chính quyết định khả năng cập nhật. Nhấn tiêu đề cột cập nhật `orderBy` đã kiểm tra tên cột, đổi ASC/DESC và đọc lại trang đầu. Menu Tập lệnh dùng HTML Popover top-layer và tính vị trí theo viewport để không bị `table-toolbar-slot` cắt. Từ 23/11/2026, state của menu lưu nguồn neo là nút toolbar hoặc tọa độ chuột; `contextmenu` trên bề mặt dữ liệu mở lại đúng popover và tự chặn ở input/textarea/button/contenteditable để không chiếm menu soạn thảo hay menu cột. Cùng menu có thao tác đóng băng theo cột active hoặc cột mang `data-table-column` tại vị trí chuột phải. `TableDataGrid` dùng `ResizeObserver` đo header, tính offset tích lũy và sinh quy tắc sticky cho cột số dòng cùng các cột từ đầu đến cột đích; chọn lại thao tác xóa state và toàn bộ quy tắc sticky. `Ctrl+Alt+D` được App định tuyến theo tab đang chọn, nên tab Table đổi target riêng và giữ tên bảng. `MenuEditor.InsertScriptAsync` đọc schema thực tế của `dbo.wcommand` và `dbo.command`, bỏ cột identity/computed/rowversion rồi sinh literal SQL đúng Unicode, binary, số và ngày. `MenuEditor.SaveAsync` dùng cùng metadata để ghi dòng `command` ngay sau `wcommand` trong một transaction khi tạo menu mới. Bridge `project.menu.insertScript` được gọi từ F12 hoặc menu chuột phải của cây chức năng.

Từ 03/12/2026, `ProjectConventions.FormControllers` giải entity nội tuyến được dùng làm tham số `showForm`; `XmlIncludes.Dependencies` theo entity/DOCTYPE ngoài file trong project với giới hạn độ sâu và chống vòng lặp. `project.controller` đưa cả file phụ thuộc và các controller form tìm thấy vào cây. `MenuEditor.ResourcesAsync` dùng cùng đồ thị để danh sách tài nguyên F3 không bỏ sót form khai báo qua entity.

Từ 01/12/2026, `DatabaseObjectScript.ReadAsync` và luồng Generate Update dùng chung `BuildDropCreate` cho table, view, procedure và function. Script mở đầu bằng `sysobjects` cùng `OBJECTPROPERTY(id, 'IsEncrypted') = 0`, `DROP` theo loại object và `GO`, sau đó giữ hai dòng `QUOTED_IDENTIFIER` dạng comment và chuẩn hóa `ALTER`/`CREATE OR ALTER` về `CREATE`. Tên object trong điều kiện được escape literal; lệnh DROP dùng schema/name đã quote. `TableDefinition` tự kết thúc batch nên bộ ghép không chèn `GO` trùng.

Cập nhật 18/11/2026: Table Tool gửi thêm `orderBy` vào câu đọc đã qua `ReadOnlyQuery.Validate`; UI gợi ý tên cột cùng `ASC`/`DESC`. F8 tại lưới quy vùng chọn về danh sách dòng, xác nhận một lần và gửi batch `delete` chứa đầy đủ khóa chính. Infrastructure kiểm tra tập khóa, tham số hóa DELETE, thực hiện cả batch trong transaction rồi làm mất hiệu lực snapshot. `SqlSuggestions` phân tích buffer hiện hành để bổ sung biến `DECLARE`, biến bảng và bảng tạm từ `CREATE TABLE`/`SELECT INTO`; dữ liệu này không cần truy vấn schema SQL Server.

Cập nhật tiếp 18/11/2026: Table Tool hiển thị trạng thái/lỗi bằng toast React đưa lên `document.body` và xác nhận F8 bằng `Modal`, vì vậy không phụ thuộc hộp thoại trình duyệt và không làm đổi chiều cao vùng dữ liệu. WHERE/ORDER BY dùng grid 7/3 và stack ở màn hẹp. `App` chuyển danh sách snippet đã lưu vào provider Monaco bằng `setEditorSnippets`; provider nhận trigger `/`, lọc khóa bắt đầu bằng `/` và chèn body dưới dạng Monaco snippet với caret offset cũ. Lịch sử dùng cập nhật optimistic và hàng đợi 140 ms theo project; bridge `project.history.removeMany` gọi một lần `ProjectFileActions.RemoveHistory` với `HashSet`, chỉ ghi JSON khi thực sự có mục bị xóa. Phạm vi kiểm chứng cùng ngày: TypeScript typecheck và production build đạt; 95 WebView checks đạt, gồm fixture xóa lịch sử theo lô; publish Windows x64 self-contained và 12 smoke WebView2 đạt. Chưa đo độ trễ trên file lịch sử LAN thực tế có số lượng rất lớn.

Từ 27/11/2026, SqlRunner chỉ thêm số dòng bị ảnh hưởng khi RecordsAffected không âm và diễn đạt thành **Thực hiện lệnh thành công, đã thay đổi N dòng.** App chọn Kết quả khi có tập kết quả và Thông báo khi lệnh thành công không trả bảng. Phạm vi kiểm chứng: formatter tiếng Việt với 4 dòng, 119 WebView checks, TypeScript/Vite production build và publish Windows x64 self-contained.

Cũng từ 27/11/2026, `SqlTraceStream` xóa các ký tự UTF-16 NUL mà rowset trace để lại bên trong `TextData` dài. Đây là ký tự phân khối, nhưng clipboard Windows xem NUL đầu tiên là kết thúc `CF_UNICODETEXT`. Ngoài ra, `textarea` chuẩn hóa CRLF thành LF nên chỉ số vùng chọn không thể dùng để cắt trực tiếp chuỗi SQL gốc; sau 105 lần xuống dòng, cách cũ lệch khoảng 105 ký tự và dừng giữa dòng 106. `ProfilerTool` dùng nguyên chuỗi gốc khi chọn toàn bộ, chỉ dùng giá trị DOM khi sao chép một phần, đồng thời chuẩn hóa NUL trước khi ghi clipboard. Fixture giao diện dùng SQL 112 dòng có NUL giữa dòng 106 để ngăn cả hai lỗi quay lại. Phạm vi kiểm chứng: 120 WebView checks, 21 kiểm tra giao diện Profiler, TypeScript/Vite production build và publish Windows x64 self-contained.

Từ 02/12/2026, `MenuEditor.SaveAsync` ở chế độ thêm mới ghi `wcommand` rồi sao chép các cột cùng tên sang `command` bằng `INSERT ... SELECT` trong transaction SERIALIZABLE của SYS. Cột riêng của command dùng mặc định SQL hoặc giá trị theo kiểu cơ sở. Cả hai dòng được đọc lại để kiểm tra NULL trước commit. WebView dùng `WorkbenchNotice` cho kết quả lưu và `ConfirmDialog` cho xác nhận bỏ bản nháp. Fixture LocalDB kiểm tra mapping, mặc định theo kiểu và rollback cả hai dòng khi mặc định command trả NULL.

Từ 02/12/2026, nút tải lại sidebar phát `resetVersion` khi tab SQL Profiler đang được chọn. `ProfilerTool` dừng polling, gọi `profiler.reset`, xóa buffer/lỗi rồi khởi động lại với target và cấu hình đang dùng. `DeveloperTools.StopTraceAsync` tách tham chiếu trace khỏi trạng thái trước khi cleanup và thử dọn đủ ba engine; lệnh reset bỏ qua lỗi cleanup để một reader đã chết không khóa lần chạy kế tiếp, còn lệnh Dừng thông thường vẫn báo lỗi cleanup. Phạm vi kiểm chứng ghi trong `PLAN.md`.

## Tải menu ERP và Mobile

Ngày 11/12/2026, luồng mở dự án từ WebView dùng `project.targets` để xác định App/SYS. Nếu App dùng `%Database` và hai cấu hình tương thích trên cùng máy chủ, phép dò App mở kết nối theo đúng cấu hình SYS và chạy trong ngữ cảnh `master`. Khi `project.commands` mở SYS, SqlClient lấy lại kết nối từ pool. Luồng vẫn kiểm tra quyền truy cập, ưu tiên `_A` rồi `_App` và có đường dò trực tiếp trên cấu hình App khi cần.

Đo ngày 11/12/2026 trên cùng hồ sơ ERP, mỗi bản 7 tiến trình mới. Trung vị từ gọi `project.targets` đến khi trả cây Web giảm từ 7,47 xuống 2,55 giây. Số kết nối vật lý giảm từ 2 xuống 1. Nội dung cây và App DB đã chọn khớp ở cả 14 lượt. Phép đo dừng ở backend WebView, trước bước vẽ giao diện.

DB Object dùng App của dự án để tải sẵn 200 dòng đầu sau khi các lượt menu Web và Mobile trên SYS kết thúc. Mở vùng DB Object sớm dùng chung lượt tải đang chờ. Đổi dự án hủy yêu cầu nền cũ. Tải lại tường minh vẫn truy vấn dữ liệu mới. Tìm nội dung so khớp tên trước và chỉ đọc định nghĩa SQL khi tên chưa khớp và object có định nghĩa. Nội dung tiếp tục dùng `OBJECT_DEFINITION` theo ngữ cảnh và quyền của kết nối hiện tại.

Đo DB Object ngày 11/12/2026 trên cùng hồ sơ ERP. Mỗi bản đo 5 lượt menu Web/Mobile qua backend, trung vị 123 ms và 122 ms. Trong một lượt trên mỗi bản Windows, mở DB Object khoảng 3 giây sau menu, thời gian tới khi vẽ 200 dòng giảm từ 2.065 ms xuống 30 ms. Đây là thời gian chờ sau thao tác mở vùng DB Object, phần khởi tạo kết nối App vẫn xảy ra khi tải nền. Mỗi ca tìm nội dung đo 7 lần trên từng bản. Ca chuỗi có kết quả giảm từ 313 xuống 224 ms, ca không khớp giảm từ 1.387 xuống 1.266 ms. Kết quả và thứ tự trang khớp ở cả hai bản với từ khóa có kết quả, không khớp, Unicode và ký tự đại diện hiểu theo nghĩa chữ.

### Cây File và mẫu in của báo cáo

Ngày 10/12/2026, LSCode mở rộng đợt chính dựa trên đường dẫn quy ước và tham chiếu nhận diện được từ khảo sát FCode. Controller được dò theo ASPX, hoặc theo `PageMetadata.xml` trong workspace với menu Mobile. Các mẫu in có đường dẫn xác định, Grid Detail trực tiếp và cấu hình Upload có khai báo được đưa vào **Source chính**. Include nhiều tầng và mẫu chỉ xác định được nhờ chỉ mục nằm trong **Tìm thêm**. Cây hợp nhất theo đường dẫn và lượt dò mở rộng dùng lại kết quả kiểm tra tồn tại của đường dẫn include. Phạm vi đối chiếu FCode là đọc mã và hai ảnh mẫu. Hồ sơ tách nguồn Mobile riêng vẫn cần đối chiếu khi chạy FCode và LSCode trên cùng dự án.

Chế độ **Chọn** lưu danh sách theo controller. Hộp thoại **Sao chép file** dùng đường dẫn chương trình hoặc `MobilePath` của dự án đích. Backend giữ thư mục tương đối, phát hiện xung đột và coi xác nhận ghi đè là xác nhận cho nội dung file đích tại lúc xem trước. Backend kiểm tra lại ngay trước khi thay thế tệp. Một tiến trình bên ngoài vẫn có thể sửa đích trong khoảng giữa hai thao tác đó trên SMB.

Đo ngày 10/12/2026 trên cùng báo cáo mẫu SMB. Bản trước trả 3 file chính, không có mẫu in, trong 571 ms ở lượt đầu. Bản Windows mới trả 5 file chính gồm 2 mẫu in trong 140 ms ở lượt đo cuối, và trả 288 đường dẫn ở lượt **Tìm thêm** sau khoảng 2,6 giây. Lượt đo trung gian trước khi thêm bộ nhớ đệm đường dẫn include đã hết thời gian sau 40 giây. Các phép đo là thời gian backend và chịu ảnh hưởng của trạng thái mạng và bộ nhớ đệm.

Từ 09/12/2026, [ControllerSourceDiscovery](../src/LSCode.Infrastructure/ControllerSourceDiscovery.cs) trả file chính và các file khớp trực tiếp trong thư mục chuẩn với `project.controller` ở chế độ `primaryOnly`. Nút **Tìm thêm** mới chạy dò đầy đủ, dùng chỉ mục tên file theo thư mục gốc và dùng lại nội dung đã đọc khi lần include hoặc thu thập thông tin source. Thay đổi đường dẫn trong LSCode và lệnh **Tải lại** làm mất hiệu lực chỉ mục. Tab File giữ kết quả của request đang hoạt động. Chẩn đoán nhóm bắt đầu sau khi dò đầy đủ và đợi lượt đọc file editor hiện tại.

Trong XML báo cáo, `templateFile` ưu tiên `Templates/Excel`, `reportFile` ưu tiên `Templates/Rpt` và FastReport dùng đường dẫn `.frx` hoặc khai báo engine tương ứng. Các form dùng chung mẫu chỉ tạo một mục trong cây. Generate Update giữ kiểm tra tệp còn tồn tại trên SMB trước khi ghi gói.

Đo ngày 09/12/2026 ở lớp dịch vụ native trên một báo cáo mẫu SMB, khi giao diện còn tự động dò đủ source. Lần gọi đầu của bản cũ trả 286 đường dẫn sau 4.790 ms. Bản đo so sánh phát nhóm chính sau 500 ms và trả 288 đường dẫn sau 3.295 ms, gồm hai mẫu in được xác nhận. Hai lần gọi kế tiếp trả nhóm chính sau khoảng 2–3 ms. `DocumentStore` đọc file Filter trong 52,5 ms ở lần đầu và dưới 3 ms ở hai lượt sau. Đây là phép đo backend qua SMB. Mốc editor và menu Web/Mobile được kiểm tra riêng bằng fixture WebView, chưa có số đo hai mốc đó trên profile ERP thật.

Từ 01/12/2026, thanh file dùng chính `ControllerGroup.files` đã tải để gắn tab vào controller, ưu tiên controller được mở gần nhất nếu một file dùng chung. Nhóm thu gọn chỉ dựng một tab controller có số file; state chỉ cho một nhóm mở ngang, còn **Bỏ nhóm** loại riêng controller đó khỏi phép nhóm trong phiên hiện tại. Menu chuột phải trên tab file dùng cùng state để bỏ nhóm hoặc xóa ID controller khỏi danh sách loại trừ và nhóm lại. Khi active document đổi, thanh tab mở nhóm sở hữu file và `scrollIntoView` tab đang active; bấm thu nhóm không bị effect mở lại vì document ID không đổi. Tab không có đường dẫn controller, SQL độc lập và tab công cụ giữ luồng cũ. Phạm vi kiểm chứng: TypeScript/Vite production build, 151 kiểm tra WebView và 13 smoke checks trên bản Windows publish đạt; smoke thao tác đủ thu, mở và nhóm/bỏ nhóm bằng menu chuột phải trên hai file giả, không dùng dữ liệu khách hàng.

Bộ dò source WebView lần theo tên cố định ở đối số đầu của `showForm`, `openForm` và `loadForm` trong Main ASPX hoặc controller .f/.xml. Cây File và tài nguyên F3 tra tên file không phân biệt hoa thường, duyệt tiếp form lồng và bỏ qua tên đã duyệt. Tên ghép hoặc truyền qua biến cần được xác định lúc chạy nên không suy ra từ source tĩnh. Luồng tạo danh mục từ mẫu giữ phạm vi file cũ.

Nút mã Web trong cây và kết quả tìm kiếm gọi `openMenuEditor` như F3, dùng chung kiểm tra bản nháp chưa lưu. Có thể mở Main từ cây File.

Ô tìm chức năng dùng `entry.link` (trường Main trong form ERP) cùng tên, SysId và mã để lọc cục bộ.

Khi mở dự án có kết nối theo web.config, ProjectDatabase đọc file từ SourcePath hiện tại của profile. WebConfigPath cũ chỉ dùng với profile chưa có SourcePath. Nút tải lại web.config cũng thao tác trong thư mục source.

Từ 01/12/2026, lần mở dự án gửi yêu cầu cây Web trước. Khi lượt Web kết thúc, LSCode kiểm tra Mobile ở nền. Thanh chuyển Web / Mobile xuất hiện khi cây Mobile có mục. Nút tải lại ở Web kiểm tra lại Mobile song song. Ô tìm chức năng chuẩn hóa giá trị tìm kiếm của từng nút một lần theo cây đang hiển thị.

Triển khai ngày 17/11/2026: [tối ưu và tích hợp Mobile](../docs/specifications/ERP-MENU-PERFORMANCE-MOBILE.vi.md). WebView gọi `project.commands` với `kind/refresh/context` tới `ProjectDatabase.CommandsAsync` (source Shell được Compile Link vào Infrastructure). Web dùng một connection, đọc schema rồi chạy batch có Startup; `command_id/sysid` nằm trong result cuối. Cache tối đa 8 ngữ cảnh, TTL 5 phút, gộp request đồng thời và invalidate sau khi lưu menu. Cây Web vẫn ba cấp. Mobile đọc `dbo.dvcommand`, dựng không giới hạn độ sâu theo `wmenu_id0`, dùng `bar/bar2` và `sysid`; tab Mobile lazy-load và không bật F3/F12. Source Mobile đi qua fallback `sysid` của `project.controller`, kể cả dự án còn thư mục Main. Chưa có benchmark LAN hoặc smoke database ERP thật.

Cập nhật 18/11/2026: batch Mobile không dùng `THROW` vì một số SYS FAST cũ không parse cú pháp SQL Server 2012 này. Kiểm tra thiếu `dbo.dvcommand` dùng `RAISERROR` rồi `RETURN`, giữ tương thích mà không thay đổi dữ liệu hay quy tắc dựng cây.

Cập nhật 19/11/2026: [form F3 Web](../docs/guides/ERP-MENU-EDITOR.vi.md) tải bản ghi SYS độc lập với lần dò file, hủy lần dò cũ khi Main/SysId đổi và giữ kết nối App của dự án để mở từng bảng Dir. Native kiểm tra kết quả INSERT trước COMMIT và rollback khi bản ghi mới còn NULL. Fixture SQL cục bộ kiểm tra cả bản ghi gửi thiếu trường và mặc định SQL trả NULL. Chưa đo thời gian trên nguồn ERP qua LAN.

Cập nhật 25/11/2026: chọn node trong `FunctionTree` gọi `openController` với `preserveNavigation`, vì vậy controller và diagnostics vẫn tải nhưng sidebar không chuyển sang File và component cây không bị unmount; state `expanded` theo ID được giữ. `selectedCommands` tiếp tục tách Web/Mobile và `data-selected` tô cả tên lẫn mã của dòng hiện hành. Lệnh **Làm mới menu** trong context menu gọi `loadCommands(kind, true)` để truyền `refresh: true` xuống `project.commands`; dữ liệu mới thay thế cây nhưng component và các ID cũ được giữ nên nhánh mở/lựa chọn còn tồn tại không bị reset. Phạm vi kiểm chứng: TypeScript, Vite production build và Chrome fixture `--menu-regression` 9 kiểm tra; chưa đối chiếu menu vừa thêm trên SYS ERP thật.

Cập nhật tiếp 25/11/2026: `MenuEditor.NewAsync` tra menu đang chọn trong `dbo.wcommand` trước khi tạo bản nháp. Nếu `wmenu_id` có hậu tố số, mã mới giữ nguyên `wmenu_id0`, tăng hậu tố theo đúng độ rộng và tiếp tục tăng khi mã kế tiếp đã tồn tại; mã cũ không có hậu tố số vẫn dùng quy tắc tạo nhánh trước đây. Fixture dùng mã mẫu `03.69.43`, không chứa dữ liệu khách hàng. Phạm vi kiểm chứng: TypeScript/Vite production build, 114 WebView checks và Chrome `--menu-regression` 11 kiểm tra đạt; kiểm tra tích hợp SQL đã được thêm nhưng không chạy được do máy hiện tại không có SQL instance cục bộ. Chưa nghiệm thu trên SYS ERP thật.

Hiệu chỉnh cùng ngày theo nghiệm thu giao diện: click menu thông thường gọi `openController` với điều hướng mặc định để chuyển sang tab File. Khối `FunctionTree` được giữ mounted bằng `display: none/contents` khi đổi tab, nên state mở nhánh bên trong không mất; `selectedCommands` tiếp tục giữ dòng được chọn để tô đậm khi người dùng quay lại tab Chức năng. Riêng luồng chọn menu cho Advance Note vẫn dùng `preserveNavigation` vì đó là hộp chọn phụ trợ. TypeScript/Vite production build và .NET build sạch; Chrome fixture xác nhận đủ chuỗi Chức năng → File → Chức năng.

Hiệu chỉnh 26/11/2026: trạng thái `suppressControllerFileSelection` tách lựa chọn trong cây controller khỏi `active.path` của editor. Nhấp tên menu bật trạng thái này trước khi tải controller, nên chỉ chuyển sang File và mở rộng cây mà không tô Main hoặc file đang active từ trước; mở file trực tiếp hoặc bấm mã menu đi qua `setActiveId` để khôi phục lựa chọn bình thường. Tab editor hiện có không bị đóng và dữ liệu chưa lưu không bị thay đổi. Phạm vi kiểm chứng: TypeScript/Vite production build đạt, Chrome `--menu-regression` đạt 13 kiểm tra và `--controller-diagnostics-regression` đạt 7 kiểm tra bằng fixture không chứa dữ liệu khách hàng. Bộ UI tổng quát dừng trước kịch bản menu tại locator cũ **Chạy F5**; chưa smoke trên project ERP thật.

## Sinh source danh mục ERP

`CatalogSourceTool` và `CatalogSourceGenerator` dùng bridge `catalogSource.*` cho đọc mẫu, xem trước và xuất. Native dùng chung bộ dò Main/Dir/Grid/Filter với Menu ERP, giữ encoding qua `DocumentStore`, kiểm tra fingerprint của nội dung xem trước rồi chuyển thư mục staging thành thư mục đầu ra. Thiết kế bảng SQL đi qua `catalog.*` và giữ transaction riêng. [Đặc tả và cách dùng](../docs/specifications/CATALOG-TABLE-DESIGNER.vi.md).

`CatalogDescriptionTool` giữ parser quy ước ở WebView vì người dùng phải duyệt và có thể sửa toàn bộ đề xuất trước khi gọi bridge. Dòng đầu tạo tên danh mục/bảng; các dòng sau sinh kiểu theo nhóm mã, chuỗi, số, thập phân/tiền và trạng thái. `CatalogDefinition` vẫn là chốt kiểm tra kiểu/kích thước và dựng SQL phía .NET, nên payload sửa tay không bỏ qua xác thực. Modal dùng một vùng cuộn giữa hai thanh cố định; dropdown, toast và xác nhận đều dùng component LSCode.

## Điều hướng XML và QLYC

Hộp Lệnh mở QLYC bằng `@@`, Xem lỗi bằng `@L`, Thống kê bằng `@T`. Theo xác nhận ngày 18/12/2026, lịch lập trình dùng `nbphyc.ngay_bd_th` và `ngay_dk_ht`, hạn hoàn thành dùng `ngay_dn_ht`. Khi chọn mới đầu mục, lấy `ma_lt1` và `ma_tester1` từ yêu cầu cho `nbctdaumuc.ma_lt` và `ma_tester`. Truy vấn và lưu được kiểm tra trên SQL mẫu.

Khi lưu, `RequestTracking.SaveAsync` đọc lại `StandardCatalogUser` từ SettingsStore, tra `userinfo.name` lấy `id` trong cùng giao dịch và ghi `nbphyc.user_id2`. Với database kết thúc bằng `_A`, tra database cùng tên thay hậu tố bằng `_S`. Với tên khác, tra tại chính database kết nối. Các ô lọc trên lưới độc lập với người ghi nhận thay đổi.

Xem lỗi hiện gọi `dbo.nb_bcctl` với khoảng ngày OK và mã dự án. Truyền rỗng cho nhân viên và bộ phận, sau đó lọc `ma_lt` và `ma_tester` trên từng dòng vì store gộp ba vai trò trên phiếu. Đã đối chiếu các cột trả về trên SQL QLYC ngày 18/12/2026.

Phiên bản trước khi dùng store: Xem lỗi đọc `nbctyc.xtype = '2'`, lọc `ma_lt` và `ma_tester` độc lập. Ngày duyệt lấy từ `nbphyc.ngay_duyet` qua `stt_rec`. Chọn ngày tạo lỗi dùng `nbctyc.datetime0`, loại các dòng thiếu ngày tạo. Mặc định dùng ngày duyệt vì phần lớn dòng lỗi thiếu ngày tạo khi kiểm tra SQL ngày 18/12/2026. Đối chiếu mã người dùng trong `nbphyc.user_id0` và `user_id2` với `userinfo.id` của cơ sở dữ liệu hệ thống.

Ngày 18/12/2026, đối chiếu `RequestTracking.cs`, `RequestTracking.tsx` và cấu trúc SQL QLYC. Danh sách dùng `nbphyc.ngay_duyet`, View All dùng `ngay_ht`. Trạng thái yêu cầu lấy từ `nbphyc.trang_thai`, danh mục từ `nbdmttyc`. Lỗi nằm ở `nbctyc` với trạng thái riêng, loại lỗi và nội dung. Ghi chú nằm ở `nbphycnote.ghi_chu`. Liên kết bằng `stt_rec`. Lưu sửa trực tiếp trạng thái và dòng mới nhất của từng đầu mục trong `nbctdaumuc`. Dòng mới lấy người lập trình và tester từ `ma_lt1`, `ma_tester1`. Kiểm chứng ghi bằng SQL fixture và giao diện bằng Playwright.

Modal Ctrl+G dùng hai cột TAG và DETAIL theo bố cục tham chiếu FCodeViewer. Mỗi TAG dùng một màu từ nhóm token thư mục hiện có và giữ tương phản theo theme LSCode. `fields` trỏ Start vào field đầu, End vào field cuối. `views` là nhóm độc lập và liệt kê từng `view id`. Parser bỏ `items`, bỏ `text` trong script và chỉ nhận khai báo hàm JavaScript. Điểm nhảy lấy theo offset trong buffer đang sửa. Phạm vi kiểm chứng ngày 18/11/2026 gồm fixture XML cho đủ năm nhóm, TypeScript/Vite production build và publish Windows x64 self-contained; chưa smoke trực quan modal với file ERP thật.

`FileSections.tsx` phân tích buffer editor thành nhóm thẻ và mục con để Ctrl+G nhảy theo offset, không đọc lại file trên đĩa. `Ctrl+Alt+C` là lệnh riêng: `CommandBox` nhận `@@`, sau đó `RequestTracking` gọi các bridge `requestTracking.list` và `requestTracking.statistics` trong `DeveloperTools`.

Trước thay đổi ngày 04/12/2026, `RequestTracking.cs` ưu tiên đọc kết nối QLYC tương thích từ `HKCU\\Software\\FCoder\\Qlcv` ở cả Registry 32/64-bit và giải mã theo định dạng FCode cũ. Nếu không có, giao diện dùng một target SQL đã đăng ký trong LSCode. Truy vấn dùng `CommandTimeout = 0` qua `ProjectDatabase`, tham số hóa người dùng/ngày/năm, dùng `RAISERROR + RETURN` để tương thích SQL Server FAST cũ và không chứa dữ liệu nhân viên cụ thể. Phạm vi kiểm chứng ngày 18/11/2026: frontend build, Infrastructure/Desktop build, 155 WebView checks có SQL fixture, 146 Core checks và 12 smoke WebView2; chưa kiểm chứng cơ sở dữ liệu QLYC thật trên máy không có cấu hình Registry.

Bản đầu ngày 04/12/2026 lưu chuỗi kết nối QLYC ở `qlyc.json` trong thư mục dữ liệu LSCode. Bản sau cùng ngày chuyển sang [appsettings.json](../docs/guides/WEBVIEW-RUNNING.vi.md#cấu-hình-qlyc) cạnh tệp thực thi, với khóa `ConnectionStrings.QLYC`. Danh sách, Category và thống kê dùng cùng kết nối. Bridge chỉ trả tên người xử lý mặc định. Category và thống kê ẩn phần lẻ theo mặc định, còn tổng được tính từ số gốc.

Khóa `ConnectionStrings.QLYCEncrypted` nhận nguyên văn chuỗi FCode `Qlcv`, ưu tiên khi có giá trị và được giải mã cục bộ trong bộ nhớ. LSCode lấy chuỗi mã hóa từ tệp cấu hình.

Ngày 27/11/2026, đối chiếu luồng Category trong `fcontrol/frmQLCV.cs`, lớp được `FcodeViewer` gọi khi mở QLYC. Fcode tải danh mục từ `dbo.nbdsdaumuclt` và ghép chi tiết `dbo.nbctdaumuc` theo `stt_rec` của yêu cầu và `ma_daumuc` của đầu mục. Cột Chọn phản ánh `chon`, Số lượng phản ánh `so_luong`, Lập trình phản ánh `ma_lt` và Tester phản ánh `ma_tester`. Thao tác ghi của Fcode có điều kiện theo người dùng và máy. LSCode dùng Category để xem dữ liệu của yêu cầu đang chọn.

QLYC lấy tên mặc định từ `StandardCatalogUser` của lần đồng bộ danh mục chuẩn đã lưu. Luồng lưu thiết lập thông thường giữ lại trường này vì giao diện có thể đang giữ bản thiết lập cũ. **View All** dùng kết nối danh sách đang chọn. Dòng tổng bộ phận cộng theo từng cột, gồm cả các giá trị TB đã tính cho từng nhân viên. Các luồng được kiểm chứng bằng bài kiểm thử WebView với SQL Server cục bộ và trình duyệt Chromium dùng dữ liệu fixture. Chưa kiểm chứng trên cơ sở dữ liệu QLYC đang sử dụng.

### Callout entity F12

Lớp chắn giới hạn trong editor. Bấm lớp chắn hoặc nhấn Esc đóng pop-up cuối và giữ các pop-up cha. Bộ chặn cuộn chỉ áp dụng cho nền editor, nên các vùng còn lại vẫn nhận thao tác.

Từ 20/11/2026, `XmlIncludes.Find` trả thêm tên và phạm vi `Start/Length`. Với entity nội tuyến, phạm vi là riêng nội dung trong dấu nháy; với entity `SYSTEM` hoặc DOCTYPE, phạm vi là file đích. Chỉ số được tính trên bản đã che comment nhưng giữ nguyên độ dài và xuống dòng, nên vẫn ánh xạ đúng về buffer gốc, kể cả buffer chưa lưu.

WebView mở file nguồn để giữ encoding/nội dung đầy đủ nhưng dựng một model Monaco chỉ chứa phạm vi cần xem. Offset trong model rút gọn được cộng lại với `Start` trước khi gọi F12 lần nữa. Request lồng nhau gửi thêm `contextPath/contextText` của XML gốc; Core thử đồ thị khai báo của file hiện hành trước rồi mới dò từ gốc. Cách này xử lý trường hợp file `.txt` con chứa `&Job.Nested.Key.a;` trong khi khai báo của entity đó nằm ở DTD cha.

Callout trong `.editors` được quản lý thành một chuỗi có `id`, `parentId` và `level`; mỗi node giữ model/editor Monaco riêng. F12 từ một node giữ chuỗi tổ tiên, giải phóng nhánh hậu duệ cũ của node đó nếu có, rồi nối thêm callout con lệch theo tầng. Đóng một node giải phóng document/model của node đó và mọi hậu duệ; đóng lá không ảnh hưởng cha. Từng callout hiện đường dẫn, có checkbox toàn file và giữ Ctrl+F12/mở tab. Khi chuỗi chưa rỗng, một lớp chắn fixed chặn con trỏ trên toàn nền và listener `wheel`/`touchmove` ở capture phase hủy cuộn ngoài `.entity-peek`; cuộn bên trong Monaco của các callout vẫn được giữ. Phạm vi kiểm chứng: fixture Core cho entity nội tuyến, file ngoài và đồ thị cha; 105 WebView checks; production build; regression Playwright 14 bước cho callout, khóa cuộn, F12 lồng thành nhánh cha–con, vòng đời đóng nhánh và toàn file. Chưa kiểm chứng trực quan trên source FAST ERP thực tế có nhiều mức lồng.

## IntelliSense XML theo FcodeViewer

Khảo sát ngày 28/11/2026 đối với `FCodeViewer.urView`, `fcontrol.EditorViewer` và `AutoCompleteSrc`. `EditorViewer.setStyleAutoComplete` chuyển ngữ cảnh theo vị trí trong XML. Các vùng `script` và command `Checking` dùng JavaScript. Các vùng `commands`, `response`, `queries`, `query` và `processing` dùng SQL. Vùng `css` dùng CSS và `toolbar` dùng XML. `AutoCompleteSrc` đọc danh mục XML từ `htmlsnippet.xml`, JavaScript từ `viewsrcsnippet.xml`, SQL từ `viewsrcsqlsnippet.xml` và CSS từ `csssnippet.xml` theo cấu hình Fcode. Danh mục chứa mẫu chèn, gợi ý giá trị theo thuộc tính và gợi ý thành viên theo đối tượng.

`AutoCompleteSrc.InitField` đọc tên, kiểu, cờ ẩn và tiêu đề của field trong `grid` và `dir`. Nhánh XML dùng field hiện hành làm nguồn dự phòng khi gõ giá trị trong `view`. Ctrl+Space gọi danh sách, Enter hoặc Tab chấp nhận, Esc đóng. Thanh công cụ FcodeViewer có điều khiển ngôn ngữ thủ công. Ctrl+\` mở luồng chọn và sửa tệp danh mục snippet riêng. Các lệnh `<f.…`, `<fx.…`, `<l.…` sinh cấu trúc từ `header.xml`. Phạm vi xác nhận là khảo sát tĩnh mã tham chiếu và cấu trúc danh mục cài cục bộ.

Trong LSCode, provider Monaco gửi nội dung đang sửa và vị trí con trỏ tới `xml.complete`. `FastXmlCompletion` tách vùng XML, SQL, JavaScript và CSS, xác định phạm vi chèn và tìm gợi ý theo tiền tố. `FastEditorCompletion` tìm theo thứ tự đường dẫn tuyệt đối `LSCODE_FCODE_SNIPPETS`, thư mục `FAST\FCode\Config\snippet` ở cùng ổ với LSCode và thư mục FCode trong Program Files (x86). Danh mục cài sẵn trong `Assets` của bản publish bổ sung mục còn thiếu hoặc cung cấp dữ liệu khi không tìm được tệp hợp lệ từ Fcode. Các danh mục được giữ trong bộ nhớ của phiên ứng dụng.

Với JavaScript nhúng trong View XML, LSCode đóng gói toàn bộ [viewsrcsnippet.xml](../src/LSCode.Shell/Assets/viewsrcsnippet.xml) từ danh mục FCode trên máy phát triển. Thứ tự ưu tiên là danh mục FCode cục bộ, danh mục `viewsrcsnippet.xml` đi kèm, rồi `jssnippet.xml` đi kèm. Ví dụ `cl` chèn `console.log(...)`.

Kiểm chứng ngày 28/11/2026 gồm 166 kiểm tra Core, 209 kiểm tra WebView với SQL Server fixture và danh mục Fcode cài cục bộ, 9 kiểm tra Chromium cho thao tác gợi ý và 12 kiểm tra smoke trên bản Windows đã publish.

### Ghost text trong editor

Monaco nhận gợi ý inline từ `xml.complete` hoặc `sql.complete` mà không gửi ID kết nối. Provider dùng vùng chèn do bộ phân tích XML trả về hoặc tiền tố SQL cục bộ. Phần hiển thị chỉ nối tiếp tiền tố đang gõ. Khi danh sách IntelliSense hoặc ghost text đang hiện, Monaco xử lý Tab trước luồng nhảy giữa placeholder của LSCode.

Từ 01/12/2026, bridge xử lý riêng yêu cầu inline SQL để bỏ lượt đọc và phân tích tệp snippet. Với SQL nhúng, mục snippet trùng tên không lấn át từ khóa trong gợi ý inline. Monaco nhận nhiều ứng viên theo thứ tự nguồn, đổi lựa chọn bằng Alt+] hoặc Alt+[. Đuôi từ khóa theo kiểu chữ của ký tự cuối tiền tố, còn tên XML và định danh dùng đúng cách viết của nguồn. Phần gợi ý hiển thị chữ đứng với độ đậm kế thừa từ editor.

## Xem trước Grid/Dir và phân loại template Studio

Controller Preview dựng bố cục từ buffer XML trong editor qua `xml.controllerPreview`. `XmlControllerPreview` đọc kiểu trường và độ rộng có hiệu lực tại từng dòng Dir. Giao diện dùng thông tin đó để dựng ô xem trước và vẫn cho đối chiếu category và lưới chi tiết. Nguồn đối chiếu ngày 30/11/2026 là hai bản JavaScript `dirpreview.js` và `dirview.js`.

Đối chiếu XML Dir thực tế ngày 03/12/2026 cho thấy tham chiếu `[field].Description` có thể lấy footer chứa `div.Break` hoặc `div.LabelDescription`. Preview nhận diện hai dạng này để vẽ đường phân cách và căn nhãn theo cột. Nhãn tiền hạch toán dùng chữ mặc định trong XML vì mã tiền tệ được FAST gán từ ngữ cảnh phiên lúc chạy. Kiểm thử dùng XML mẫu có cùng cấu trúc bố cục.

Dynamic Template Studio xác định loại từ thư mục. `templates/*.json` là SET và `templates/get/*.json` là GET. Manifest v1 tiếp tục lưu danh sách SET ở `templates` và dùng `getTemplates` cho danh sách GET nếu có. Loại là metadata của Studio. JSON runtime của từng template giữ cùng cấu trúc hiện có. Studio vẫn đọc sample cũ nhưng snapshot dùng để ghi metadata hoặc bản nháp bỏ nội dung sample.

Khi mở thư mục thiếu manifest, [TemplateStudioTool](../src/LSCode.Infrastructure/TemplateStudioTool.cs) báo trạng thái riêng cho giao diện và chỉ gọi ghi manifest khi người dùng xác nhận tạo. [ProjectRepository](../src/DynamicTemplateStudio.Infrastructure/ProjectPersistence/ProjectRepository.cs) đưa file template đã xóa vào cùng giao dịch ghi manifest. Bản nháp ghi nhận các template được dò thấy nhưng đã bỏ khỏi phiên chỉnh sửa, để lần mở nháp sau không tự thêm chúng lại. File sample rời vẫn được giữ trên đĩa.

[TemplateStudio](../src/LSCode.Web/src/features/TemplateStudio.tsx) gửi JSON mẫu và cấu hình bảng hiện tại đến [SampleInferenceService](../src/DynamicTemplateStudio.Infrastructure/JsonPath/SampleInferenceService.cs) để xem trước field. JSONPath của field bắt đầu từ mỗi bản ghi của bảng. Dữ liệu mẫu đã dán chỉ dùng trong hộp thoại, còn tên, kiểu và đường dẫn được ghi qua luồng lưu project. Kiểm thử WebView .NET ngày 18/12/2026 kiểm tra thư mục chưa có manifest, template trên đĩa, bản nháp và suy kiểu qua lời gọi bridge.

Dữ liệu mẫu có thể chứa một đoạn thuộc tính JSON như `"data": [...]`. Studio suy ra nguồn cho mảng object cấp đầu tiên. Nếu có nhiều mảng, Studio dùng mảng khớp với From hiện tại hoặc yêu cầu chọn một nguồn. JSONPath trong field vẫn tính từ từng phần tử, ví dụ `$.Code`. [TemplateSerializer](../src/DynamicTemplateStudio.Infrastructure/Serialization/TemplateSerializer.cs) đọc JSON runtime của tab **JSON Preview** bằng cùng cơ chế dùng khi mở file template. Khi áp dụng, Studio giữ định danh và loại GET/SET của template đang chỉnh sửa, thay mã, phiên bản, Execute và cấu hình bảng theo JSON.

## Workspace Main, nguồn snippet và điều hướng bảng

`ProjectConventions.ResolveMenuFile` ưu tiên đường dẫn chính xác dưới root/Main. Với link có thư mục ảo không tồn tại, nó fallback theo đúng tên file trong `Main`, giới hạn 1.000 kết quả và vẫn từ chối đoạn `..`; `project.controller` đưa file ASPX đã tìm thấy vào đầu danh sách để `ControllerExplorer` dựng node Main cùng source controller.

Theo triển khai ngày 18/11/2026, provider SQL nhúng XML lấy riêng biến session FAST `@@...` từ `sqlsnippet.xml` qua `snippet.completions`. Từ 28/11/2026, editor XML dùng `xml.complete` với danh mục theo ngữ cảnh ở mục trên. Editor SQL thông thường tiếp tục gọi nguồn gợi ý Infrastructure. Các mẫu legacy có khóa `ss...` bị loại khỏi `CompletionSnippets.Get` và được `DeveloperTools.ReadSnippets` ánh xạ sang nhóm **SQL dựng sẵn** trong tab Snippet, tránh làm nhiễu danh sách gợi ý bảng/cột.

Table Tool giữ điều hướng ô trong `TableDataGrid`: Home/End đổi cột trong dòng hiện hành, còn Ctrl+G do `TableTool` sở hữu để mở modal gợi ý metadata và gửi yêu cầu focus cột xuống lưới. F5 vẫn đi qua command `sql.run`; `App` định tuyến sang nút Chạy của tab bảng đang chọn thay vì chạy nhầm editor SQL.

Phạm vi kiểm chứng ngày 18/11/2026: TypeScript typecheck/production build, 153 Core checks, 158 WebView checks gồm fixture SQL cho link Main có thư mục ảo, build Desktop không warning và publish Windows x64 self-contained. Chưa smoke bằng menu ERP thật có nhiều file ASPX trùng tên trong các nhánh Main.

## Đồng bộ danh mục chuẩn QLYC

Đối chiếu ngày 20/11/2026 với `GetConnectionQLYC`, `GetProjectToSync` và `Reg.GetRegValue` của FSD Studio cài trên máy. Bản này dùng `FSG_A` và đọc `CurrUser` từ nhóm `RE` của bảng `options` trong SQLite `config.db`. LSCode tìm cấu hình cạnh FSD Studio đang chạy trong cùng phiên, mở SQLite ở chế độ chỉ đọc và tiếp tục cho phép nhập tên thủ công.

LSCode gọi `dbo.ns_getListDept` qua tham số `@Name`. Nút Đồng bộ thử lại bằng tên phát hiện được nếu danh mục trả rỗng cho tên đã lưu. Profile khớp theo mã dự án được cập nhật tại chỗ nếu còn hoạt động. Mã mới được thêm vào catalog LSCode, profile ngừng dùng được giữ nguyên. Kết nối SQL dùng điểm chính trước và thử điểm dự phòng nếu mở kết nối đầu thất bại.

Phạm vi kiểm chứng ngày 20/11/2026 gồm truy vấn thật qua điểm chính, lập kế hoạch trong bộ nhớ, đọc SQLite fixture, giao diện với bridge giả lập và smoke WebView2. Điểm dự phòng hết thời gian chờ khi kiểm tra kết nối từ máy này.

## Khởi động SQL Profiler

`profiler.defaults` trả về tiền tố database, kiểu xác thực và đường dẫn executable từ cấu hình hoặc SSMS mặc định. `profiler.start` với `engine: "auto"` ưu tiên SQL Trace qua SSMS. Khi thiếu SSMS, tài khoản Profiler riêng hoặc SQL Server 2008 dùng bộ thu [SQL Trace tích hợp](../src/LSCode.Infrastructure/SqlTraceStream.cs); kết nối dùng SQL Server 2012 trở lên mới chọn Extended Events. Version được đọc từ `SqlConnection.ServerVersion`, không suy đoán theo tên instance. Tab giữ kết nối tại lúc bắt đầu thu và chỉ dừng khi người dùng bấm Dừng hoặc đóng tab. Hai instance chuẩn `SQL2008` và `SQL2014` dùng tài khoản Profiler riêng ở lớp native để có quyền `ALTER TRACE`; mật khẩu không truyền qua bridge hoặc hiển thị trên UI.

Đối chiếu ngày 20/11/2026 với `ucQuery.btnProfile_Click` của FSD Studio, `ProfilerTool`, `DeveloperTools` và `SqlTraceSession`. Đã kiểm tra tự chạy và chọn executable bằng fixture giao diện, thu và dọn phiên thật bằng Extended Events trên LocalDB, chạy smoke và publish. Chưa chạy SQL Trace bằng SSMS trên máy này.

Bổ sung ngày 20/11/2026 sau khi tái hiện lỗi quyền Extended Events. Bộ thu tích hợp dùng SQL Trace qua kết nối `master`, lọc tiền tố database trên server và xác nhận lại trước khi gửi sự kiện vào lưới. Đã thu câu SQL mẫu và dọn phiên trên LocalDB, đồng thời xác nhận mở, đọc và đóng phiên có lọc trên máy chủ SQL2014. Tài khoản thu riêng có quyền trace cấp máy chủ và có thể thiếu quyền truy vấn trực tiếp vào database dự án.

Bổ sung ngày 23/11/2026 sau lỗi `Incorrect syntax near 'THROW'` và lỗi quyền `SP_TRACE_CREATE` trên SQL Server 2008. Batch cấu hình và dọn SQL Trace dùng `RAISERROR(..., 16, 1)` kèm `RETURN`; batch khởi động Extended Events không còn wrapper `TRY/CATCH/THROW`. Regression dùng `TSql100Parser` để kiểm tra ngữ pháp SQL Server 2008, kiểm tra version 10.x được định tuyến sang SQL Trace và kiểm tra hai instance chuẩn dùng tài khoản Profiler riêng. Phạm vi tự động đạt 109 WebView checks; chưa smoke phiên thu trên instance SQL Server 2008 thật của người dùng.

Bổ sung ngày 26/11/2026 cho chẩn đoán câu SQL lỗi. Cả TraceHost dùng template SSMS, SQL Trace tích hợp và Extended Events đều thu sự kiện bắt đầu câu lệnh, severity cùng thông báo lỗi. Giao diện ghép theo session (hoặc database/login khi trace không có session), tô nền câu SQL gây lỗi severity từ 11 rồi đặt dòng thông báo chữ đỏ ngay sau; `User Error Message` severity dưới 11 hoặc có tiền tố `Warning:` chỉ là cảnh báo và không tô đỏ. Nhấp một lần ô SQL chỉ chọn nội dung; nhấp đúp mới gọi clipboard bằng giá trị đầy đủ trong model, không đọc chuỗi đã bị CSS rút gọn, rồi hiện toast xác nhận. Fixture hồi quy dùng câu SQL/danh mục giả; chưa kiểm chứng với dữ liệu ERP thật.

Bổ sung ngày 27/11/2026 cho cột ID. Giao diện lấy `ProfilerEvent.Application`: SQL Trace tích hợp đọc cột `ApplicationName`, Extended Events đọc action `client_app_name`, còn TraceHost chuyển tiếp `ApplicationName` của sự kiện SSMS. Cột này giúp phân biệt nguồn gọi như `1` hoặc `.Net SqlClient Data Provider` mà không thay đổi số thứ tự dòng `#`. Phạm vi kiểm chứng gồm 120 WebView checks, TypeScript/Vite production build và 23 kiểm tra Chrome chuyên biệt cho Profiler; dữ liệu kiểm thử là fixture, chưa thu lại trên SQL Server ERP thật.

Bổ sung ngày 04/12/2026 cho vòng đời Desktop. `StudioWindow.OnClosing` trước đây gọi `ServiceProvider.DisposeAsync` trực tiếp; nếu `DeveloperTools.DisposeAsync` không dọn được Profiler, DI container đã chuyển sang trạng thái disposed nhưng catch lại giữ cửa sổ, khiến mọi command sau đó báo `Cannot access a disposed object: IServiceProvider`. Luồng mới gửi `profiler.stop` qua MediatR khi provider còn sống. Chỉ khi dọn thành công mới dispose container; lỗi dọn trace giữ nguyên DI để người dùng tiếp tục thao tác và thử lại.

## Chẩn đoán khai báo theo controller

Từ 23/11/2026, `project.controllerDiagnostics` nhận project root, danh sách file do `project.controller` đã tìm và các buffer Monaco chưa lưu. Infrastructure chuẩn hóa đường dẫn, chỉ đọc `.f`/`.xml` nằm trong root, ưu tiên buffer rồi gọi `XmlTools.InspectEditor` cho từng file. Kết quả lỗi cứng có `path/message/line/column/severity`; cảnh báo semantic về field/view vẫn ở bảng Vấn đề nhưng không làm đỏ cây file. API tách khỏi cache controller để kết quả cũ không quay lại sau khi source đã sửa.

WebView giữ diagnostics theo document thay vì một mảng dùng chung. `ControllerGroup.problems` lưu trạng thái theo đường dẫn cho cây file; marker realtime của Monaco cập nhật file đang sửa ngay và một lượt quét controller có debounce đồng bộ các file phụ thuộc/include. Mỗi pane lấy lỗi theo `doc.id`, vì vậy pane sạch không xóa banner của pane lỗi. Màu đỏ và banner chỉ dựa trên severity `error`.

Phạm vi bộ phân tích là XML/DTD của FAST. Entity chưa khai báo được phát hiện kể cả khi entity đại diện cho đoạn hàm nhúng; chưa có bộ phân tích call graph JavaScript toàn cục. Fixture không chứa đường dẫn, thông tin xác thực hoặc dữ liệu khách hàng.

Phạm vi kiểm chứng ngày 23/11/2026: regression Chrome chuyên biệt xác nhận bấm trực tiếp tên chức năng, file lỗi đỏ, banner đúng vị trí/đường dẫn và tự xóa sau khi thêm khai báo; TypeScript/Vite production build đạt; 111 WebView checks, 156 Core checks và 12 smoke WebView2 trên bản Windows x64 self-contained đạt. Bản chạy được cập nhật tại `artifacts/publish-webview/LSCode.WebView.exe`; chưa nghiệm thu với source FAST ERP thật của người dùng.

## Metadata source controller và store theo báo cáo

Từ 03/12/2026, `ControllerSourceInfo` trong Core là bộ đọc chung cho Generate Update và editor. Bộ đọc nhận đường dẫn cùng nội dung `.f`/`.xml`, xác định nhánh Dir/Filter/Grid, đọc các thuộc tính `table`, `code`, `order`, `type` từ khai báo `dir/grid` đầu tiên kể cả khai báo tham chiếu nằm trong comment đầu file, rồi thu tên procedure từ lệnh `exec`/`execute`. Tên procedure không có schema được chuẩn hóa về `dbo`; lời gọi động không có tên tĩnh không được suy đoán.

`project.controller` trả thêm `stores` sau khi quét source controller và các entity/DOCTYPE phụ thuộc. Generate Update hiển thị tập này dưới cây Source ERP và bỏ truy vấn danh sách procedure chung của database. Nút store chỉ thêm vào SQL Object của tab App/Sys đang chọn và không thêm trùng.

Bridge `xml.controllerInfo` dùng buffer editor hiện thời làm nguồn chính, theo các entity ngoài file nằm trong project để hợp nhất store rồi trả metadata cho `ControllerInfoPanel`. `ProjectDatabase.WebCommandsAsync` mang thêm cột `type` của `dbo.wcommand` trong `CommandEntry.MenuType`; WebView truyền giá trị này theo controller đang mở và hiển thị `D` là **Danh mục**, `V` là **Chứng từ**, trống là **Báo cáo**. Loại chức năng không lấy từ `dir/grid.type`. Hai điểm hiển thị store — `ControllerInfoPanel` và Source ERP của Generate Update — cùng loại store khi `MenuType` là `D` hoặc `V`; chỉ báo cáo mới hiện. Panel nằm giữa toolbar và editor, các giá trị bấm để sao chép; trạng thái thu nhỏ được giữ ở WebView và hiện lại bằng icon `BadgeInfo` trên toolbar. Phạm vi kiểm chứng gồm 169 Core checks, 154 WebView checks, production build và Chrome chuyên biệt cho hiển thị/thu nhỏ/mở lại; entity ngoài file đang sửa chưa lưu chỉ được phản ánh sau khi lưu hoặc tải lại.
## Thao tác source ERP

Đối chiếu ngày 03/12/2026 với `urView.RefreshWebConfig`, `EditorViewer` và `frmGoTo` trong FcodeViewer/fcontrol. LSCode áp dụng dấu mốc `App_Data` khi dò từ file active, giới hạn trong dự án, kiểm tra XML và ghi lại nguyên byte. GoTo dùng cấu trúc Tag/Detail, điều hướng bàn phím và phục hồi lựa chọn gần nhất. Menu phụ chuyên biệt của GoTo trong FcodeViewer nằm ngoài phạm vi triển khai này.

Preview dùng HTML mẫu và CSS/JavaScript đi kèm để đối chiếu nút toolbar Green và quy tắc đặt `categoryIndex="-1"` bên dưới tab. CSS tại thư mục dự án đã được đọc. Không tìm thấy rule riêng cho `div.Break` hoặc sprite Green tại thư mục đó. LSCode vẽ đường ngăn ngang và dùng biểu tượng có sẵn của UI.

## Debug SQL và giảm khóa đọc

Từ 07/12/2026, `ProfilerTool` có trạng thái Debug SQL tạm thời trong phiên và lựa chọn nullable `StudioSettings.ProfilerDebugPreference` lưu riêng. `null` nghĩa là chưa tùy chỉnh và luôn khởi động ở trạng thái tắt; `true`/`false` là lựa chọn **Luôn bật**/**Luôn tắt** do người dùng chủ động lưu bằng menu chuột phải hoặc Cài đặt. Nhấp trái icon chỉ đổi trạng thái phiên, không ghi cấu hình. Khi bật, lượt F5 lỗi cú pháp/biên dịch an toàn gọi `sql.debug.execute` để chạy lại đúng batch lỗi một lần; lỗi runtime hoặc lỗi bên trong procedure không tự replay để tránh lặp thao tác ghi. Khi tắt, không có lượt replay, editor không gắn marker debug và lưới Profiler không dùng màu debug cho cặp source/lỗi. `SqlExecutionError.BatchStartLine` định vị batch sau `GO`, còn `Number` phân biệt nhóm lỗi có thể replay, tránh chạy lại các batch trước đã có thể commit. Câu SQL được chọn trực tiếp trong Profiler vẫn có nút **Chạy lại để debug** thủ công.

Từ 08/12/2026, `DeveloperTools.DisposeAsync` gọi `StopTraceAsync(ignoreCleanupErrors: true)`. Luồng đóng cửa sổ không gửi lệnh `profiler.stop` bắt buộc trước khi dispose nữa, vì SQL Server có thể đã xóa trace sau thời gian máy khóa. Cleanup khi thoát là best-effort nên không chặn đóng ứng dụng; lệnh **Dừng** thông thường vẫn gọi `StopTraceAsync()` để báo lỗi thật.

`SqlRunner.ExecuteAsync` thiết lập `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED` ngay sau khi mở kết nối nếu request debug hoặc tùy chọn `StudioSettings.SqlReadUncommitted` đang bật. Cách này tương đương phạm vi đọc `NOLOCK` mà không viết lại SQL tùy ý, nên không làm hỏng alias, CTE, `EXEC` hoặc DML. Chế độ chỉ giảm shared lock của thao tác đọc; không loại khóa ghi, có thể trả dirty/non-repeatable/phantom read và vì vậy mặc định tắt. Replay tự động chỉ dùng batch đã gây lỗi; thao tác replay SQL tùy ý trong Profiler vẫn cần một lần bấm riêng của người dùng.

Phạm vi kiểm chứng ngày 07/12/2026: TypeScript/Vite production build, 169 Core checks và 166 WebView checks. Chưa đo blocking trên SQL Server ERP thật hoặc xác nhận hành vi của store dài có giao dịch ghi.

## Bộ Filter, Grid, Lookup được khai báo qua entity

Từ 14/12/2026, `project.controller` gửi `project.controller.progress` theo mã yêu cầu cho lượt mở **Source chính**. Giao diện đặt Main và controller trực tiếp vào cây khi nhận đợt đầu, rồi cập nhật tập đầy đủ khi bridge trả kết quả cuối. Lượt dò lập một chỉ mục đường dẫn cho các thư mục controller để dùng lại khi tra quan hệ, đọc tối đa tám file ứng viên đồng thời và dùng lại nội dung đã đọc trong lượt đó. Chỉ số `erp.controller.first` đo lần vẽ đầu, `erp.controller.primary` đo lúc hoàn tất source chính và `erp.controller.complete` đo lượt **Tìm thêm**.

Tối ưu lần mở đầu chạy truy vết entity của các định nghĩa trực tiếp song song, tối đa tám luồng, giữ thứ tự định nghĩa đầu vào. Bộ đệm trong từng lượt cho phép các luồng dùng chung một lần kiểm tra tồn tại hoặc đọc khi gặp cùng đường dẫn. Lượt sau tạo bộ đệm mới để đọc source hiện tại.

Luồng gửi dần gom các đường dẫn đã xác nhận từ Main, controller trực tiếp, entity và vòng duyệt quan hệ vào `PrimarySourcePreview`. Bridge gửi danh sách tích lũy khi có thêm file theo nhịp 350 ms trong lúc dò và gửi ngay ở các mốc chính. Bộ dò vẫn trả kết quả cuối theo thứ tự cũ. Giao diện dùng cùng mã yêu cầu để nhận các đợt mới, hiển thị số file trong tiêu đề Source chính và ngừng nhận khi chuyển chức năng.

Từ 10/12/2026, `ControllerSourceDiscovery` xử lý dependency entity/DOCTYPE ngay trong giai đoạn source chính. Bộ dò đọc lời gọi `showForm/openForm/loadForm` trong entity ngoài file; controller hậu tố `Filter` được mở rộng thành họ chung tiền tố `Filter`, `Form`, `MultiForm`, `Grid`, `MultiGrid`, `Lookup`. Ngoài quan hệ xuôi, lượt chính lập chỉ mục giới hạn trên các file controller cùng tiền tố nghiệp vụ và nhóm `View`, rồi theo `CheckRelativeParameter`, `ParentController`, entity định danh đầy đủ và controller Grid/Form. Cách khoanh vùng này tránh đọc toàn bộ source trên đường dẫn mạng nhưng vẫn tìm được các file gọi ngược về controller menu. Cây giao diện xếp nhánh theo `Dir`, `Filter`, `Grid`, `Lookup`, `Report`; lượt **Tìm thêm** tiếp tục đảm nhiệm include sâu và tài nguyên mở rộng.

Fixture dùng entity ngoài file gọi `zcBIPSalesOrderFilter`, với các controller `zcBIPSalesOrderFilter/Grid/Lookup` ở hai định dạng `.f`/`.xml`, và xác nhận chính xác sáu file được trả về trong `primaryOnly`. Fixture quan hệ ngược kiểm tra thêm chuỗi `CheckRelativeParameter` và entity controller. Đối chiếu ngày 10/12/2026 trên source thật DVCIQ4 cho `socthda.aspx`/`SVTran` trả 76 đường dẫn ở lượt chính; số lượng có thể khác ảnh FCodeViewer cũ vì source hiện tại có thêm file, nhưng đã có đủ các nhóm `SVIssue`, `SVOrder`, Lookup và Discount Promotion. Không thay đổi source khách hàng. Phạm vi kiểm chứng tự động và publish được ghi tại PLAN.

## Tab nhóm controller

`App.tsx` vẫn giữ một mục nhóm cho mỗi controller, nhưng nhóm được render thành khối dọc: hàng trên là tab tên controller và số file, hàng dưới là các tab file liên quan khi nhóm mở. `styles.css` dùng màu xen kẽ theo vị trí nhóm để người dùng phân biệt nhiều controller; file thường không bị đổi hành vi. Trạng thái bỏ nhóm và menu chuột phải dùng lại state hiện có, nên không phát sinh mô hình lưu cấu hình mới.

Luồng trước phiên bản 1.2.0: `ProgramLauncher` dùng Web Host 2 cho cả mở thường và mở với user mặc định. Nút **Cài Extension** mở Chrome Extensions và thư mục Chromium. Tài khoản mặc định lưu trong DPAPI theo dự án. Cơ chế vé cũ chấp nhận chuyển host khi đường dẫn phân hệ khớp. Phần [Tiện ích FAST 1.2.0](#tiện-ích-fast-120) mô tả điều kiện khớp Web Host và luồng popup hiện tại.

Luồng **Mở với user mặc định** dùng vé một lần của ProgramLoginManager. Đường dẫn chức năng dạng /Main/feature mở /Main/login. Extension nhận cả /Main/login và /Main/Login.aspx, dùng cùng định danh đăng nhập trên cùng origin và thư mục dự án. Đã đối chiếu DOM trang mới ngày 29/12/2026, gồm các trường FAST LoginExtender hiện có.

Menu Mobile tìm source chính và source liên quan trong Đường dẫn Mobile của dự án. Khi trường này trống, dùng workspace hiện tại.

Khi chưa cấu hình Đường dẫn Mobile, LSCode dò thêm App_Mobile và App_Service cùng cấp với workspace và dùng App_Data/Controllers/Mobile để tìm controller. Ưu tiên App_Mobile nếu cả hai thư mục cùng có controller Mobile.

## Decrypt SQL

Tab công cụ [SqlDefinitionTool](../src/LSCode.Web/src/features/SqlDefinitionTool.tsx) gửi tên object và ID kết nối đã đăng ký đến `schema.definitions`. [DatabaseObjectScript](../src/LSCode.Infrastructure/DatabaseObjectScript.cs) đọc metadata bằng một truy vấn có tham số trong database đó và trả kết quả theo thứ tự nhập. Định nghĩa đọc được giữ nguyên văn bản từ SQL Server. Các trường hợp mã hóa, thiếu quyền đọc, không thấy metadata và loại chưa hỗ trợ có trạng thái riêng.

Tệp `.sql` do người dùng chọn được đọc bằng luồng mở tệp của Desktop, hiển thị kèm tên nguồn trong khung xem trước. Nút mở trong tab SQL giữ kết nối tra cứu. Tên object và nội dung trong bài kiểm tra Chromium là dữ liệu mẫu.
