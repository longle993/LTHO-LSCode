# Kế hoạch và nghiệm thu

- [x] Tích hợp sửa màu Thống kê trên nền mã 1.2.1 build 2, bổ sung kiểm tra màu trước và sau khi đóng băng.

- [x] Lưu cột đóng băng riêng cho ba màn hình và thêm lịch dưới ô nhập với chọn tháng, nhập năm.

- [x] Cập nhật lưới QLYC, Xem lỗi và Thống kê, lịch ngày Việt Nam và điều hướng về Lệnh. Kiểm thử bằng Playwright với dữ liệu mẫu.

## QLYC ngày 18/12/2026

- [x] Chuyển Xem lỗi sang `nb_bcctl`, kiểm tra cột trên SQL QLYC, kiểm thử SQL mẫu và chạy Playwright cho ba thẻ.

- [x] Tách thẻ Xem lỗi và Thống kê, bổ sung lọc dự án, cảnh báo hạn, lịch lập trình và người phụ trách đầu mục.

- [x] Ghi người sửa khi lưu QLYC và bổ sung kiểm thử SQL cho đổi trạng thái, chỉ sửa Category và tên người dùng không tồn tại.

- [x] Thêm Xem lỗi theo khoảng ngày, lập trình và tester, thay dropdown, thêm Ctrl+E và nhập số nguyên cho Category.

- [x] Đối chiếu trường ngày duyệt, trạng thái, đầu mục và nguồn ghi chú, lỗi trên SQL Server.
- [x] Kiểm tra bộ lọc và lưu bằng SQL fixture, chạy Playwright với `--request-tracking-regression`, build và publish staging. Bộ SQL chung dừng sau các ca QLYC tại ca controller `legacy.f`.

## Decrypt SQL

Thứ tự triển khai là SQL-1 → SQL-2 → SQL-3. Bố cục A đã được duyệt.

- [x] SQL-1. Bổ sung truy vấn metadata theo lô, dùng tham số và giữ thứ tự người nhập. Ca SQL Server cục bộ đạt với định nghĩa đọc được, mã hóa, thiếu object và tên ngoài database. Bộ `--sql` dừng ở ca tìm controller chỉ có tệp `.f`; 254 kiểm tra WebView mặc định đạt.
- [x] SQL-2. Tích hợp tab và bộ chọn kết nối hiện có. Chromium xác nhận nhiều kết quả, đổi kết nối, chọn tệp mẫu, sao chép và mở tab SQL đúng kết nối.
- [x] SQL-3. Kiểm tra bố cục hẹp và theme sáng/tối trên Chromium. Build và publish đè Windows staging, đối chiếu hash gói giao diện. EXE staging đạt 14 mục smoke.

## So sánh văn bản trong tab công cụ

- [x] Đối chiếu điểm mở So sánh và vòng đời tab SQL Profiler. Dùng lại Monaco và bộ đọc tệp hiện có.
- [x] Tích hợp tab công cụ, hai khung nhập và chế độ kết quả trong cùng vùng. Giữ nội dung khi chuyển tab và khi quay lại sửa.
- [x] Kiểm tra tab So sánh trên Chromium với văn bản mẫu ở giao diện sáng và tối. Bao phủ sửa, thêm, xóa, khung trống, hai bên giống nhau, chọn tệp và chuyển tab. Chạy lại hồi quy SQL Profiler.
- [x] Build và publish đè staging, đối chiếu các tệp giao diện đã publish và hash cấu hình tại chỗ. EXE staging đạt 14 mục kiểm tra smoke Windows.

## YC cập nhật

- [x] Bỏ nút **Cập nhật LSCode từ mã nguồn** khỏi Cài đặt, giữ luồng cập nhật từ GitHub Releases.
- [x] Giữ xử lý chép đè file CSV và merge project hiện có.
- [x] Build, publish staging, kiểm tra EXE và push lên `Sub-Main`.

## Sửa dữ liệu và tra định nghĩa SQL

- [x] Kiểm tra bằng Playwright luồng gõ và tự lưu ở bảng mẫu có khóa duy nhất, Ctrl+Alt+D đồng bộ App/Sys, Ctrl + chuột trái mở định nghĩa từ SQL và tìm khai báo trong XML.
- [x] Build và publish Windows staging.
- [ ] Đối chiếu khóa định danh, dữ liệu xem trước và quyền cập nhật của `userinfo2` trên Sys thực tế khi được giao kiểm tra trực tiếp.

## Kiểm thử và bàn giao Sub-Main

Phạm vi là các thay đổi giao diện và thao tác trên bản `3e7a3f3`, dùng bản Windows staging để nghiệm thu.

| Hạng mục | Tiêu chí nghiệm thu |
| --- | --- |
| Cây file | Bật và tắt **Ẩn .f** trong tab File. Sau khi lấy source vào dự án đang mở, cây hiện file mới và tab Tìm kiếm cập nhật kết quả nếu đang sử dụng. |
| Trình soạn thảo | Chuyển nhóm chọn và focus file đầu tiên. Ctrl+D nhân dòng trong editor và Ctrl+Z hoàn tác. Ctrl+D trong bảng dữ liệu vẫn thêm key vào SQL Data. |
| Bảng lệnh | Tìm từng mục Cài đặt. Chọn gợi ý mở đúng mục, gồm **Phím tắt**, **Trình soạn thảo** và **Cập nhật**. |
| Thanh tiêu đề | Các nút sát mép phải, vùng bấm rộng và icon đổi theo trạng thái phóng to hoặc khôi phục. Danh sách ĐVCS chỉ hiện các đơn vị thực tế và chọn sẵn đơn vị đầu tiên. |

- [x] Build và publish bản staging. Đã kiểm tra tự động bộ lọc .f, Ctrl+D trong editor và điều hướng tới sáu mục Cài đặt.
- [ ] Nghiệm thu luồng chuyển nhóm, cửa sổ Windows và sao chép source trên dự án thử được cấp quyền. Ghi kết quả và lỗi tái hiện.
- [ ] Sửa lỗi nghiệm thu nếu có, kiểm tra lại và push lên `Sub-Main`. Chỉ thực hiện merge liên quan đến `main` khi người dùng yêu cầu rõ.

## Bộ chọn đơn vị và nút cửa sổ

- [x] Bỏ mục trống trong danh sách đơn vị, tăng vùng bấm ở góc trên phải và cập nhật biểu tượng theo trạng thái cửa sổ Windows.
- [x] Playwright kiểm tra với hai đơn vị mẫu, bố cục từ 375 đến 1440 px và chuyển biểu tượng bằng sự kiện mô phỏng từ WebView2.
- [x] Build giao diện và xác minh bản Windows trong `artifacts/publish-webview-staging`.

## Quay lại LSCode sau khi chạy nền

- [x] Đối chiếu với lần điều tra chạy hai phiên. Tạm dừng kiểm tra source và hiệu ứng Giáng sinh khi mất focus, đồng thời giữ vòng lưu bản nháp.
- [x] Ghi chẩn đoán WebView2 và thêm đường đóng cửa sổ từ Windows khi renderer gặp lỗi.
- [x] Build và publish đè staging, đối chiếu các tệp publish và hash cấu hình. Đạt 227 kiểm tra WebView .NET, 169 kiểm tra Core, hai nhóm Playwright và 14 kiểm tra smoke trên EXE staging.
- [x] Với EXE staging và hồ sơ mẫu, thu nhỏ cửa sổ 90 giây rồi khôi phục và mở Cài đặt. Buộc renderer dừng, xác nhận log, đóng bằng Windows và mở lại đúng nội dung bản nháp đã lưu. Ca để lâu với dự án thật vẫn chờ tái hiện.

## Thiết kế lại Cài đặt WebView

Phạm vi đã chốt ngày 16/12/2026. Giữ hộp Cài đặt hiện tại, chia thành sáu mục, có thẻ xem trước theme và xác nhận trước khi bỏ bản nháp. [Thiết kế và hiện trạng](contexte/thiet-ke-cai-dat-webview.md) · [Tiêu chí SET-01 đến SET-05](SPEC.md#thiết-kế-lại-cài-đặt-webview)

Thứ tự thực hiện là **SET-P1 → SET-P2 → SET-P3 → SET-P4**. Mỗi pha có thể review riêng. Chụp mốc giao diện và đo trước khi sửa. Kế hoạch bao gồm review độc lập và bản staging để duyệt trước khi hợp nhất thay đổi giao diện. [Cách chia pha của pstack](https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/poteto-mode/playbooks/multi-phase-plan.md)

### SET-P1 · Bố cục và điều hướng

- [x] Giữ hộp thoại Cài đặt, thêm điều hướng dọc, vùng nội dung cuộn và thanh thao tác. Dùng bộ chọn mục có nhãn khi hẹp. Mở mặc định ở Giao diện và giữ điểm vào trực tiếp Phím tắt.
- [x] Đã kiểm tra điểm vào, điều hướng bàn phím, Esc và focus sau khi đóng. Có ảnh ở 1440×920, 1024×768, 480×480 và 375×700. WebView2 thật đạt kiểm tra footer và reflow ở hệ số vẽ 100% và 150%.

### SET-P2 · Thẻ theme và màu nhấn

- [x] Thay bộ chọn bằng bốn thẻ theme tĩnh từ token CSS sẵn có. Gắn trạng thái chọn bằng dấu chọn, viền và nút radio. Giữ xem trước màu nút, đặt lại và kiểm tra tương phản.
- [x] Kiểm tra bốn lựa chọn, chọn bằng chuột và bàn phím, tương phản, xem trước và đặt lại màu. Preview dùng CSS tĩnh, không sử dụng Monaco hoặc tải thêm hình ảnh.

### SET-P3 · Bản nháp, lưu và rời Cài đặt

- [x] Giữ một bản nháp khi chuyển mục. **Lưu thay đổi** thành công mới áp dụng vào IDE. Hủy, Esc, nút đóng và yêu cầu đóng cửa sổ Windows bảo vệ bản nháp. Lỗi lưu giữ dữ liệu đã nhập. Khi cập nhật cần khởi động lại, xử lý bản nháp Cài đặt trước quy trình xác nhận tài liệu chưa lưu của IDE.
- [x] Kiểm tra lưu qua nhiều mục, mở lại, xác nhận bỏ, tiếp tục chỉnh, lưu lỗi rồi thử lại, phím bị trùng, tương phản và luồng Cập nhật. WebView2 thật xác nhận xem trước, lưu và mở lại theme.

### SET-P4 · Review và bản staging

- [x] Review độc lập đối chiếu SET-01 đến SET-05, sửa các phát hiện về Esc và focus. 20 lượt đo trước và sau trên cùng máy đạt ngưỡng p95 tăng không quá giá trị lớn hơn giữa 20% mốc ban đầu và 50 ms. Đạt 56 ca Playwright liên quan. Ca mở tab Profiler riêng lỗi giống bản cũ, ca chọn executable trong Cài đặt đạt. [Phạm vi kiểm chứng](contexte/thiet-ke-cai-dat-webview.md#kiểm-chứng-bản-staging-ngày-16122026)
- [x] Build và publish đè `artifacts/publish-webview-staging`, mở trực tiếp EXE bằng dữ liệu mẫu. Đạt smoke Windows, 227 kiểm tra WebView .NET và 169 kiểm tra Core. Cập nhật đường dẫn các mục trong tài liệu sử dụng.
- [ ] Người dùng duyệt giao diện trên bản staging.

## Độ phản hồi khi chạy hai phiên WebView

Thứ tự tích hợp là I/O tài liệu và lưu trữ phiên, sau đó build bản ứng viên, đo lại và review độc lập. Phiên đo Windows chạy song song, dùng dữ liệu mẫu và tách khỏi tiến trình người dùng.

- [x] **Khảo sát.** Rà soát luồng Web, host WPF, recovery, ERP, Profiler và tích hợp Windows. Kiểm tra tiến trình và nhật ký Windows. Tái hiện một workspace trống ghi đè bản nháp của workspace khác. [Kết quả điều tra](contexte/do-phan-hoi-hai-phien-webview.md)
- [x] **Đo mốc fixture.** Đo một và hai tiến trình Windows trước sửa với cùng loại tab, cùng profile WebView2 trong ca hai tiến trình. Ghi PID, CPU và độ trễ bridge. Giữ số liệu môi trường thật làm mốc tham chiếu riêng.
- [x] **I/O tài liệu.** Kiểm tra metadata trước khi đọc, giữ xác minh nội dung định kỳ, giới hạn lượt chạy và hủy khi tab hoặc phiên không còn cần kết quả. Đã đo lại bằng hai tiến trình với source 8 MiB và kiểm thử bridge chậm.
- [x] **Lưu trữ theo phiên.** Tách snapshot, chỉ ghi khi nội dung đổi và cho từng phiên đóng độc lập. Các fixture đạt với phiên đã dừng, snapshot cũ, lưu danh mục và lịch sử truy cập đồng thời.
- [x] **Tích hợp và review.** Review độc lập theo SPEC và xử lý các phát hiện. Đạt 227 kiểm tra WebView .NET, 169 kiểm tra Core, ba nhóm hồi quy Playwright và smoke trực tiếp trên `artifacts/publish-webview-staging/LSCode.WebView.exe`. Cấu hình kết nối staging được đối chiếu bằng hash sau publish.
- [ ] **Nghiệm thu môi trường thật.** Đo DVCIQ4 và IMS, đổi lần lượt trạng thái hiệu ứng và tab trên source mạng. Lấy WPR CPU/GPU khi Windows cấp quyền. Dựa vào trace để quyết định có cần tối ưu hiệu ứng, menu ERP hoặc Profiler.

## Cập nhật LSCode từ GitHub Releases

- [x] Hồi quy lỗi DLL chẩn đoán .NET x64 còn sót khi cập nhật bản chạy trực tiếp. Fixture tái hiện thông báo `Unmanaged destination already exists` trên helper cũ. Helper mới tiếp nhận đúng tệp cùng SHA-256 và giữ nguyên bytes. Fixture có DLL khác bytes vẫn dừng trước khi sửa bản cài.

Phạm vi và tiêu chí nghiệm thu [UPD-01 đến UPD-07](SPEC.md#cập-nhật-lscode-từ-github-releases). Lập kế hoạch bằng `gpt-6.2-sol` mức medium và triển khai bằng `gpt-6.2-sol` mức low. Bản bàn giao là staging để người dùng duyệt trước khi push `main` hoặc phát hành công khai.

Thứ tự tích hợp là P1 → P2 → P3 → P4 → P6. P5 chỉ phụ thuộc P1 và có thể làm độc lập với P2–P4. P6 nhận cả P4 và P5. Tên file mới dưới đây là dự kiến. Viết và chạy bộ kiểm thử hợp đồng cho P1–P5 trước khi sửa mã sản xuất, ghi kết quả **đỏ** đúng với hành vi thiếu, rồi chạy lại sau triển khai để ghi kết quả **xanh**. Đối chiếu plan với spec trước khi viết test. Sau triển khai, rà soát độc lập diff và bằng chứng theo cùng tiêu chí. Người dùng duyệt ở bản staging khi hoàn tất P6. [Quy trình lập kế hoạch nhiều pha của pstack](https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/poteto-mode/playbooks/multi-phase-plan.md)

Đối chiếu trong repo ngày 15/12/2026: [build-webview.ps1](build-webview.ps1) đã build Web, chạy hai console runner và publish Windows x64 self-contained. [LSCode.WebView.iss](scripts/LSCode.WebView.iss) còn ghi cứng phiên bản và wildcard hiện ghi đè `appsettings.json`. [StudioWindow.cs](src/LSCode.Desktop/StudioWindow.cs) và [App.tsx](src/LSCode.Web/src/App.tsx) đã có luồng đóng/lưu/hủy, [bridge.ts](src/LSCode.Web/src/bridge.ts) gửi `window.ready`. Repo GitHub công khai `longle993/LTHO-LSCode` dùng `main`, hiện chưa có release, tag hay workflow.

Đã soát độc lập phạm vi UPD-01 → P1/P5, UPD-02 → P1/P5, UPD-03 → P2/P4, UPD-04 → P2, UPD-05 → P1/P3/P4, UPD-06 → P3 và UPD-07 → P6. Bổ sung các ca ranh giới dưới đây trước khi viết mã.

Kết quả nghiệm thu staging ngày 15/12/2026

- [x] UPD-01/02. Build hai bản Windows x64 `1.1.1` và `1.1.2`. Biên dịch Inno, đối chiếu phiên bản, SHA nguồn, hai gói và digest trong manifest. Test PowerShell xác nhận workflow chỉ phát hành sau build và một lần công bố bản đã đủ hai gói. Tám fixture publisher xác nhận chặn bản cũ, sai tag, sai digest, sai commit hoặc sai nội dung, giữ bản nháp khi tải lên gián đoạn và tái sử dụng asset hợp lệ.
- [x] UPD-03/04. Bộ WebView kiểm tra chọn gói, so phiên bản, digest và chuyển hướng. Fixture giao diện xác nhận không kiểm tra khi mở Settings, thử lại sau lỗi, chỉ cài sau khi xác nhận, hủy khi tài liệu chưa lưu hoặc lưu trước khi đóng.
- [x] UPD-05/06. Nâng cấp ZIP và Inno thật từ `1.1.1` lên `1.1.2` tại thư mục thử có dấu cách, giữ nguyên đường dẫn EXE và hash của cấu hình, file tùy chỉnh và dữ liệu mẫu. Inno dùng AppId riêng cho bài thử. Helper ZIP xác nhận phiên mới sẵn sàng trước khi chốt. Bộ PowerShell đạt 15/15, gồm lỗi khởi động, file khóa, hai yêu cầu đồng thời, dừng helper khi bản mới còn chạy, phục hồi dở dang và dọn sau khi đã commit.
- [x] UPD-07. Vite build đạt, 216 kiểm tra WebView và 169 kiểm tra Core đạt. Publish và smoke test EXE staging `1.1.0`, giữ nguyên hash `appsettings.json`. Kết quả tóm tắt ở trên dùng fixture hoặc gói Windows thật trên máy local.
- [ ] Sau khi người dùng duyệt staging, kiểm chứng trigger, quyền và digest trên GitHub Actions thực tế. Ca mạng đến release công khai và cập nhật trực tiếp từ GitHub chờ lần phát hành đầu tiên.

### P1. Chốt phiên bản và hai gói Windows — UPD-01, UPD-02, UPD-05

- [ ] File dự kiến: `build-webview.ps1`, `src/LSCode.Desktop/LSCode.Desktop.csproj`, `scripts/LSCode.WebView.iss` và script kiểm tra gói trong `scripts/`. Dùng một phiên bản số tăng dần `MAJOR.MINOR.RUN_NUMBER` của workflow cố định, dùng cùng giá trị cho lần chạy lại và ghi SHA nguồn đã checkout vào metadata phiên bản. Chọn mốc `MAJOR.MINOR` sao cho bản công khai đầu tiên mới hơn các bản Desktop đã bàn giao, gồm bản bootstrap nếu dùng để kiểm tra chính kênh đó. Chốt cặp tên `LSCode-WebView-<version>-win-x64.zip` và `LSCode-WebView-Setup-<version>-win-x64.exe`, tag `v<version>`, so sánh phiên bản theo thành phần số.
- [ ] Đỏ → xanh: build hai phiên bản giả lập liên tiếp, so sánh phiên bản EXE, giá trị ứng dụng đọc, Setup và tag dự kiến. So tệp ứng dụng trong hai gói với một thư mục publish sạch chung. Thử đặt cấu hình mẫu có giá trị trong thư mục làm việc và xác nhận hai gói chỉ có mẫu rỗng tạo từ nguồn đã kiểm tra. Thử cấu hình nguồn có giá trị và yêu cầu đóng gói dừng trước khi sinh đầu ra phát hành.
- [ ] Windows: cài Inno thử vào đường dẫn tạm có dấu cách, rồi nâng cấp tại đó. Dùng cùng `AppId` và cho bộ cài ghi dấu nhận dạng cài đặt gắn với thư mục. Loại `appsettings.json` khỏi wildcard và chỉ cài mẫu khi đích còn thiếu. Kiểm tra nâng cấp từ bản Inno cũ qua đăng ký gỡ cài đặt cùng `AppId` và đường dẫn EXE, kể cả thư mục tùy chọn. So SHA-256 của cấu hình, hồ sơ mẫu và file tùy chỉnh trước/sau.

### P2. Đọc release và chuẩn bị gói đã xác minh — UPD-03, UPD-04

- [ ] File dự kiến: dịch vụ updater phía `src/LSCode.Desktop/` và `tests/LSCode.WebView.Tests/Program.cs`. Khóa API vào `https://api.github.com/repos/longle993/LTHO-LSCode/releases/latest`. Chọn đúng asset cùng phiên bản và loại cài đặt từ P1. Ràng buộc URL tải với repo, tag, tên asset và HTTPS, kiểm tra từng chuyển hướng theo danh sách host tải GitHub cố định. Xác minh `assets[].digest` dạng SHA-256 trên dữ liệu đã tải vào thư mục tạm trước khi chạy Inno hoặc mở ZIP. Hai điểm vào để kiểm tra trước là tra release theo phiên bản và loại cài đặt, rồi chuẩn bị asset đã chọn với tín hiệu hủy. Giữ URL sản xuất cố định, truyền transport fixture từ console runner. [GitHub REST API cho Releases](https://docs.github.com/en/rest/releases/releases)
- [ ] Đỏ → xanh: metadata hợp lệ mới hơn chọn đúng ZIP hoặc Setup, bằng/cũ trả đã mới nhất, và chưa có release trả trạng thái đã mới nhất. Bao phủ tag không hợp lệ, draft/prerelease, asset sai tên hoặc phiên bản, thiếu/trùng asset, digest thiếu/sai, timeout, lỗi mạng, chuyển hướng sai miền và hủy giữa lúc tải. ZIP phải bị từ chối nếu có đường dẫn thoát đích, tên Windows không hợp lệ, liên kết hoặc đích trùng sau chuẩn hóa không phân biệt hoa thường. Kiểm tra đường dẫn lồng qua reparse point ở đích trước khi áp dụng. Mỗi lỗi để nguyên EXE, cấu hình và file tùy chỉnh.
- [ ] Thử chuyển hướng trung gian ra ngoài danh sách host chính xác, host giả hậu tố GitHub, URL có thông tin tài khoản và chuyển xuống HTTP. Chỉ dùng gói đã xác minh trong thư mục giao dịch riêng từ lúc tải tới lúc áp dụng.
- [ ] Windows: chạy adapter thật với fixture phản hồi metadata và byte gói trong thư mục tạm. Đo từ bấm kiểm tra đến trạng thái đang kiểm tra và từ lúc tải xong đến xác minh xong. Dùng cùng gói x64 ở P1 làm mốc chi phí đọc và SHA-256, báo không đạt nếu đọc toàn gói vào RAM hoặc kiểm tra chặn luồng UI.

### P3. Áp dụng ngoài tiến trình và phục hồi — UPD-05, UPD-06

- [ ] File dự kiến: `scripts/Update-LSCode.ps1` đóng gói cùng Desktop, bộ điều phối Desktop và kiểm thử fault injection dưới `tests/`. Dùng helper PowerShell ngoài tiến trình, chạy từ thư mục làm việc riêng. Giữ khóa theo thư mục cài đặt chuẩn hóa xuyên suốt phục hồi, ghi file và kiểm tra bản mới. Khóa cả đường khởi động vào thư mục đang cập nhật, có lối riêng cho tiến trình xác nhận sẵn sàng của giao dịch. Đợi phiên LSCode thoát sau khi người dùng đồng ý, kiểm tra tiến trình và file đang bị giữ trước khi sửa. Với Inno, truyền thư mục cài thực tế, đợi mã thoát rồi mở đúng EXE sau khi thành công.
- [ ] Với ZIP, giải nén và kiểm tra toàn gói trước khi yêu cầu đóng. Dùng danh sách đường dẫn do gói sinh từ bản bootstrap để xác định các file thuộc ứng dụng. Giữ `appsettings.json` đã có, dữ liệu người dùng và file ngoài gói. Khi gặp file trùng đích mà không xác định được quyền sở hữu của gói, dừng trước khi ghi. Ghi bền vững danh sách file cũ và file sẽ tạo, cùng backup, trước lần thay đầu tiên. Đặt journal và helper nơi còn truy cập được nếu EXE đích thiếu. Dùng xác nhận `window.ready` từ phiên mới đúng PID và mã giao dịch, với hạn chờ hữu hạn. Nếu bản mới không sẵn sàng, kết thúc tiến trình mới trước khi phục hồi. Lần chạy lại helper xử lý journal dở dang trước khi bắt đầu giao dịch khác. Chỉ dọn backup sau khi xác nhận commit bền vững hoặc phục hồi hoàn tất. Script hồi quy PowerShell gọi trực tiếp thao tác áp dụng và chạy lại để phục hồi, với fixture và kết quả dưới `artifacts/`.
- [ ] Đỏ → xanh: dùng thư mục tạm với bản cũ/bản mới, dữ liệu và file tùy chỉnh. Kỳ vọng dừng nguyên trạng khi còn tiến trình/file đang giữ hoặc gặp đích xung đột. Ngắt helper sau khi ghi journal, giữa lúc thay file, và sau khi mở EXE trước khi báo sẵn sàng. Khi chạy lại, yêu cầu phục hồi lặp được, trả đúng hash bản cũ và dọn file mới của giao dịch. Thử tiến trình mới thoát sớm, treo hoặc gửi sai mã, bản mới sẵn sàng, và hai yêu cầu đồng thời. Thành công sau `window.ready` phải giữ nguyên đường dẫn EXE, cấu hình và file tùy chỉnh. Cùng thư mục chỉ có một giao dịch được áp dụng.
- [ ] Ghi lệnh chạy lại helper từ ngoài thư mục đích để phục hồi ngay cả khi EXE chưa có. Thử ngắt khi bản mới còn chạy, giữa lúc phục hồi và sau dấu commit trước khi dọn backup. Hai lần nâng cấp liên tiếp phải dùng manifest của bản đang cài, cập nhật manifest cùng giao dịch và xử lý file thuộc bản cũ đã bỏ khỏi gói.
- [ ] Windows: chạy helper thật với đường dẫn có dấu và khoảng trắng, tiến trình thật giữ file, đúng PowerShell có sẵn trên Windows và cả hai loại gói. Ghi thời gian thao tác tại chỗ từ lúc tiến trình cũ thoát. Đo mở nguội bản staging trước khi đổi mã, dùng số đo để chọn hạn chờ sẵn sàng, thử ca biên ngay trước và sau hạn.

### P4. Nối thao tác Cập nhật vào Settings — UPD-03, UPD-05

- [ ] File dự kiến: `src/LSCode.Web/src/features/SettingsDialog.tsx`, `src/LSCode.Web/src/bridge.ts`, `src/LSCode.Web/src/App.tsx`, `src/LSCode.Contracts/Protocol.cs`, `src/LSCode.Desktop/StudioWindow.cs`, `scripts/test-webview-ui.mjs`. Dùng luồng save/cancel đã có. Cho hiện phiên bản đang dùng, trạng thái kiểm tra, đã mới nhất, bản mới, lỗi thử lại và tiến trình tải. Hành động **Cài đặt và khởi động lại** xác nhận trước khi bàn giao cho helper. Cho hủy ở giai đoạn trước áp dụng.
- [ ] Đỏ → xanh: không gọi mạng khi khởi động hoặc chỉ mở Settings. Một lần bấm khởi chạy một lượt kiểm tra, bản mới hợp lệ mới có hành động cài. Lỗi mạng cho thử lại, đóng hộp xác nhận hoặc hủy tải giữ EXE cũ. Trên Desktop thật, tạo chỉnh sửa chưa lưu. Chọn Hủy ở luồng đóng giữ cửa sổ và mọi file, chọn Lưu rồi xác nhận thì file chỉnh sửa còn và ứng dụng mở lại ở bản mới. Đo lúc bấm nút đến khi thấy phản hồi UI, yêu cầu phản hồi trong 250 ms trên máy kiểm thử kể cả khi fixture trì hoãn mạng.
- [ ] Đối chiếu thao tác trên Windows, gồm xác nhận, hủy và phục hồi sau lỗi trên fixture. Đưa kết quả vào bản staging để người dùng duyệt ở P6.

### P5. Ràng buộc công bố release — UPD-01, UPD-02

- [ ] File dự kiến: `.github/workflows/release.yml` và script kiểm tra/công bố trong `scripts/`. Chạy trên Windows với Inno Setup, tái sử dụng P1 và `build-webview.ps1 -Test -Publish`. Công bố là job phụ thuộc build/test/đóng gói thành công. Chỉ cấp `contents: write` cho job này. Xác minh artifact đã tải lại và SHA nguồn. Tuần tự hóa job công bố trong một concurrency group cố định, rồi đọc lại release mới nhất dưới khóa. Từ chối phiên bản thấp hơn, xử lý lần chạy lại cùng phiên bản theo SHA và hash, từ chối đè tag/release đã công bố. Dùng commit đã build cho tag. Tạo bản nháp, tải đủ hai asset, đối chiếu digest từ GitHub với SHA-256 cục bộ, rồi công bố và đặt latest ở bước cuối. Hủy trước bước đó để lại release công khai gần nhất. Bản nháp dang dở cùng phiên bản chỉ được thử tiếp khi xác minh cùng commit.
- [ ] Đỏ → xanh: chạy build thực trên Windows với fixture phiên bản, rồi dùng fixture API cho các ca thành công, thiếu gói, test lỗi, digest sai, job bị hủy trước công bố, lần chạy cũ kết thúc muộn, chạy lại cùng phiên bản và trùng tag khác commit. Kiểm tra thứ tự gọi, quyền workflow, cùng commit và điều kiện gác. Chỉ ca đủ điều kiện được chuyển bản nháp thành công khai. Ghi thời gian build/test/đóng gói trong một lượt cục bộ, đối chiếu build gốc và kiểm tra workflow chỉ publish self-contained một lần.
- [ ] Xếp hàng các job công bố với `queue: max` và giữ kiểm tra thứ tự phiên bản ngay trước công bố. Gửi một lần đổi bản nháp thành bản công khai và `latest` sau khi xác minh digest cả hai gói. Ca hủy trước lần gửi này phải giữ release hiện tại. Thử thứ tự kết thúc lệch giữa ba lần build. [GitHub Actions concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)

### P6. Kiểm chứng và bàn giao staging — UPD-01 đến UPD-07

- [ ] Chạy TypeScript/Vite production build, hai console runner .NET và hồi quy WebView. Publish đè Windows vào `artifacts/publish-webview-staging` và xác nhận `artifacts/publish-webview-staging/LSCode.WebView.exe` tồn tại, mở được và hiển thị đúng phiên bản. Dùng thư mục sạch riêng cho gói thử để staging có cấu hình tại chỗ và đầu vào đóng gói vẫn có mẫu rỗng.
- [ ] Trên Windows, dùng hai bản x64 liên tiếp cùng dữ liệu thử và tự động hóa tải từ fixture. Chạy cả ZIP và Inno trong thư mục tạm, ghi phiên bản EXE cũ/mới, đường dẫn EXE, SHA-256 các file cần giữ, kết quả hủy, lỗi digest, file khóa, rollback, phục hồi sau khi dừng helper và hai yêu cầu đồng thời. Chạy lại ca ZIP và Inno từ EXE đóng gói, xác nhận `window.ready` sau khi mở lại. Đối chiếu kết quả với từng UPD và lưu bằng chứng nghiệm thu trong `artifacts/`.
- [ ] Cập nhật `docs/guides/WEBVIEW-RUNNING.vi.md` với cách cài thủ công bản đầu có updater cho cả ZIP và Inno, sau đó dùng **Cài đặt → Cập nhật**. Gửi đường dẫn EXE staging và các gói dùng để duyệt. Thao tác GitHub thực tế gồm trigger từ push, quyền token và digest do GitHub trả sau upload sẽ được kiểm chứng khi có yêu cầu phát hành.

## Cấu hình kết nối đồng bộ dự án

- [x] Dùng chung bộ đọc với QLYC và bỏ resource nhúng. Đối chiếu mã FCode để chọn khóa giải mã riêng cho `ConnectStr`.
- [x] Giữ nguyên giá trị `ConnectStrEncrypted` do người dùng điền. Xác nhận đọc được cả hai cấu hình và mở được SQL danh mục có thủ tục `dbo.ns_getListDept`. Build giao diện, chạy 199 kiểm tra WebView, publish và xác nhận `LSCode.WebView.exe` trong bản staging.

## Chọn trình duyệt — 14/12/2026

- [x] Thêm lựa chọn trình duyệt vào cài đặt user mặc định và dùng cho hai lệnh mở web. Kiểm tra lưu riêng theo dự án và giữ lựa chọn khi đăng nhập lại trong bộ 198 kiểm tra WebView.

## Tăng tốc cây file của chức năng ERP — 14/12/2026

- [x] Đẩy nhóm Main và controller trực tiếp qua bridge trước khi dò quan hệ. Dùng lại danh sách đường dẫn đã liệt kê và giới hạn số lượt đọc đồng thời trên thư mục mạng.
- [x] Đo menu hóa đơn bán hàng trong ảnh trên nguồn mạng. Bản mới trả 6 đường dẫn đầu sau 22–132 ms và hoàn tất 93 đường dẫn sau 0,61–9,12 giây qua ba lượt. Các tập đường dẫn có cùng SHA-256 với bản trước. Thời gian toàn lượt phụ thuộc trạng thái cache và thư mục mạng.
- [x] Kiểm tra TypeScript, Vite production build, 196 kiểm tra WebView và các kịch bản giao diện tải cây theo đợt, chọn menu, sao chép file. Publish Windows vào `artifacts/publish-webview/source-tree` và chạy smoke test trên `LSCode.WebView.exe`.
- [x] Đo riêng lúc dò entity trên lần mở đầu, song song hóa các chuỗi độc lập và gộp lượt đọc trùng. Mẫu đo bổ sung trên cùng menu trả đủ 93 đường dẫn khớp bản trước trong 3,3–7,2 giây. Chạy lại 196 kiểm tra WebView và smoke test trên bản `artifacts/publish-webview/source-tree-fast`.
- [x] Trả kết quả tăng dần trong lúc dò source chính. Trên cùng menu nguồn mạng, bộ dò trả 6 file sau 52 ms, 19 file sau 1,15 giây, rồi tăng lên 20, 21 và 80 file trước khi hoàn tất 93 file sau 4,85 giây. Tập đường dẫn cuối khớp bản trước. Đạt 169 kiểm tra Core, 197 kiểm tra WebView, kiểm thử giao diện tải nhiều đợt và sao chép. Publish và chạy smoke test bản `artifacts/publish-webview/source-tree-progressive`.

## Dựng lại tiện ích FAST — 14/12/2026

- [x] Đối chiếu luồng quản lý hệ thống và nạp Đơn vị của AutoLoginFBO v4 với luồng vé LSCode.
- [x] Dựng popup LSCode, lưu hồ sơ hệ thống và giữ mật khẩu theo phiên trình duyệt.
- [x] Kiểm tra Chromium bằng trang FAST mô phỏng, vé desktop dùng một lần và smoke test EXE trong bản Windows 1.2.0.
- [x] Tái hiện lỗi trên 1.2.0 và kiểm tra bản 1.2.1 trên Chromium với Công ty nạp chậm, tên đăng nhập đã có sẵn và Đơn vị đầu tiên mang giá trị 0.
- [x] Kiểm tra thao tác một bấm trên bản 1.2.2 từ trang đăng nhập và trang `Default.aspx`, gồm xóa cookie cũ và tự bấm Nhận.
- [x] Kiểm tra bản 1.2.3 nhận diện hộp thoại đóng phiên cũ xuất hiện sau hơn 3 giây và giữ nguyên hộp thoại khác có nút Có.

## Nạp theo thao tác khi khởi động — 12/12/2026

- [x] Tách Monaco và các công cụ lớn khỏi mã được nạp khi vào workspace.
- [x] Dời dò kết nối App/Sys, menu Web/Mobile, DB Object và snippet sang thao tác sử dụng.
- [x] Kiểm tra yêu cầu bridge và tài nguyên thực tải của bản production bằng fixture.

## Tải trang đầu DB Object và tìm nội dung — 11/12/2026

- [x] Dùng chung yêu cầu tải trang App đầu tiên sau khi menu Web và Mobile đã xử lý xong trên SYS.
- [x] So khớp tên trước và bỏ qua việc đọc định nghĩa với bảng, giữ hàm tìm nội dung, quyền và thứ tự phân trang hiện tại.
- [x] Đối chiếu kết quả trên cùng hồ sơ ERP và kiểm tra thứ tự App/SYS bằng fixture Playwright. Đo từ lúc mở DB Object đến khi hiển thị dữ liệu trên cả hai bản Windows, rồi xác minh EXE trong `artifacts/publish-webview/db-object`.

## Dùng lại kết nối SQL khi tải cây menu — 11/12/2026

- [x] Đo thời gian xác định App/SYS và tải Web qua bridge trên dự án đang mở.
- [x] Dùng pool SYS cho phép dò App trên cùng máy chủ SQL tương thích, giữ phép dò ở `master` và đường kết nối riêng dự phòng.
- [x] Đo lại cùng dự án trong 7 tiến trình mới cho mỗi bản. Trung vị từ xác định App/SYS đến khi backend trả cây giảm từ 7,47 xuống 2,55 giây. Đối chiếu nội dung cây Web và App DB đã chọn.
- [x] Publish Windows x64 và chạy 13 kiểm tra khởi động từ bản xuất. Đạt 194 kiểm tra WebView và 169 Core. Các kiểm tra menu trên SQL LocalDB đạt. Bộ SQL đầy đủ dừng ở ca tìm controller chỉ có file `.f` trên cả thư viện cũ và mới.

## Source chính theo FCode và sao chép file — 10/12/2026

- [ ] **Senior dev — Đối chiếu FCode.** Dùng danh sách đường dẫn tương đối từ menu chứng từ, báo cáo và Mobile để dựng fixture có ASPX, controller, mẫu Excel/Crystal, mẫu nhập và file cùng tên không liên quan. Đối chiếu quy tắc tìm mặc định từ `urMainWCommand`, `urMainDvCommand`, `urFileLookup` và `SearchSource`. Giữ riêng những quy tắc chưa thể xác nhận từ chuỗi đã làm rối và kết quả mẫu.
  - Đã đối chiếu tĩnh và dùng fixture chứng từ, báo cáo, Mobile. Còn đối chiếu danh sách file thực tế trên FCode, nhất là với hồ sơ tách riêng thư mục nguồn Mobile.
- [x] **Senior dev — Tải cây controller.** Dò vị trí quy ước và tham chiếu xác định được ở đợt chính. Dùng chỉ mục cho đợt mở rộng, loại trùng theo đường dẫn và hủy lượt cũ khi đổi menu hoặc dự án. Menu Web/Mobile có định danh riêng. Lưu loại menu của yêu cầu Generate Update.
- [x] **Senior dev — Chọn file và xem trước đích.** Chọn theo file hoặc thư mục trong controller đang mở. Đổi dự án, đường dẫn hoặc tên file sẽ cập nhật bản xem trước. Hồ sơ giữ đường dẫn đích Mobile qua chỉnh sửa, nhập và đồng bộ.
- [x] **Senior dev — Ghi file.** Giữ thư mục tương đối. Kiểm tra tên đích, xung đột, đường dẫn thư mục và xác nhận ghi đè. Fixture kiểm tra lỗi đích không khả dụng và chạy lại. Kết quả báo từng dòng.
- [x] **Reviewer — Nghiệm thu fixture và phản hồi.** Đối chiếu mã với đặc tả, chỉnh nhận diện mẫu nhập và lưu danh tính Mobile. Chạy lại kiểm tra đổi menu, giữ checkbox, thao tác bàn phím, đích Web/Mobile, đổi tên và ghi đè.
- [x] **Bàn giao bản thử.** Publish Windows x64 vào `artifacts/publish-webview/source-fcode-copy`. Đạt 169 kiểm tra Core, 189 kiểm tra WebView, sáu bộ Playwright và 13 kiểm tra smoke từ EXE. Đã cập nhật hướng dẫn sử dụng.

## Mở source ERP theo hai đợt

- [x] Đặt file source chính trên các nhánh controller. Chỉ dò include, controller con và mẫu in khi bấm **Tìm thêm** ở cuối cây. Hiện kết quả bổ sung trong mục riêng và cung cấp cùng thao tác trong Generate Update.
- [x] Kiểm tra bản Windows x64 trong `artifacts/publish-webview/source-tim-them`. Đạt 169 kiểm tra Core, 176 kiểm tra WebView, 13 kiểm tra từ EXE đã publish và bốn bộ Playwright cho cây source, chẩn đoán, Generate Update và menu.
- [x] Đo đối chiếu lượt dò cũ và mới trên báo cáo mẫu qua SMB. Tách thời gian có nhóm file đầu tiên và thời gian trả cây đầy đủ.
- [x] Hiển thị nhóm chính sớm, hủy lượt dò cũ, bổ sung mẫu in theo XML và làm mới chỉ mục theo phiên. Thêm fixture có 128 include dùng chung và ba loại mẫu in.
- [x] Build và publish Windows x64. Đạt 169 kiểm tra Core, 175 kiểm tra WebView, Playwright cho cây theo hai đợt, chẩn đoán, Generate Update và theme, cùng 13/13 kiểm tra trực tiếp từ EXE.

## Tranh gốc và chuyển động Giáng sinh — 09/12/2026

- [x] Tách cây thông, chữ Merry Christmas và nhóm nhân vật từ tranh gốc. Tách nhà và xe tuần lộc từ tranh làng tuyết. Thêm chuyển động rơi, xoay cho bông tuyết và nhịp sáng nhẹ cho dây đèn.
- [x] Playwright kiểm tra từ thư mục publish ở desktop và 375 px, gồm các lớp ảnh và trạng thái tĩnh. Đối chiếu hash hai ảnh gốc trong bản Windows và chạy trực tiếp EXE với hồ sơ Giáng sinh mẫu, đạt 13/13 kiểm tra WebView2.

## Theme Giáng sinh xanh băng theo ảnh mẫu — 09/12/2026

- [x] Đổi bảng màu WebView và Monaco theo nền xanh băng. Thêm dây đèn, bông tuyết, cây thông, người tuyết và mũ Noel.
- [x] Thêm làng tuyết và xe tuần lộc ở giữa thanh trạng thái.
- [x] Kiểm tra màn chào, editor, thanh trạng thái, cửa sổ 375 px, giảm chuyển động và đổi theme bằng Playwright chạy từ `artifacts/publish-webview/wwwroot`.
- [x] Build giao diện và đồng bộ 101 tệp vào `wwwroot` của bản Windows, đối chiếu hash với đầu ra frontend. Cảnh thanh trạng thái chỉ thay đổi WebView.
- [ ] Chạy lại smoke trực tiếp từ bản Windows sau khi thêm cảnh thanh trạng thái. Publish .NET trong sandbox bị chặn truy cập Registry và lần yêu cầu quyền chạy EXE bị cơ chế duyệt tự động chặn do giới hạn sử dụng.

## Bố cục không gian làm việc và theme Giáng sinh — 09/12/2026

- [x] Đối chiếu ảnh WebView và mã giao diện với UI UX Pro Max. Ưu tiên giảm điểm vào trùng lặp, gom thao tác ít dùng và để phần chỉnh màu chi tiết xuất hiện khi cần.
- [x] Thêm theme Giáng sinh trong luồng theme hiện có. Playwright kiểm tra áp dụng lúc mở, chu kỳ đổi theme, Monaco, tương phản, chỉnh và đặt lại bảng màu. Bộ .NET xác nhận lưu và đọc lại theme cùng bảng màu.
- [x] Làm gọn thanh dự án và cài đặt. Playwright kiểm tra chuột, bàn phím, cửa sổ 375 px, đường dẫn, xác nhận xóa và cảnh báo tương phản khi bảng màu thu gọn. Các lượt màn chào, phím tắt và Generate Update cũng đạt.
- [x] Review theo đặc tả và sửa thứ tự xử lý Esc, chuyển theme khi tải và so tương phản nền nút phụ. Build đạt 169 kiểm tra Core, 170 kiểm tra WebView và 13/13 kiểm tra từ EXE Windows x64 đã publish với theme Giáng sinh.

## Hợp nhất Old Man và tạo bản chạy thử — 09/12/2026

- [x] Cập nhật `origin/main`, hợp nhất commit `a4860f0` và giữ nội dung nghiệm thu của cả hai nhánh trong `PLAN.md`.
- [x] Dọn 35 đường dẫn sinh tự động bằng `clean.ps1`, gồm đầu ra build và thư mục kiểm thử cũ.
- [x] Build React và Desktop, đạt 169 kiểm tra Core, 260 kiểm tra WebView với SQL Trace trên LocalDB và 13 kiểm tra khởi động trực tiếp trên EXE Windows x64 tại `artifacts/publish-webview`.
- [x] Chạy Playwright cho QLYC, màn chào và Profiler. Cập nhật bài kiểm thử Profiler theo mặc định tắt Debug SQL.
- [ ] Bài kiểm thử Workbench còn dừng ở bước mở SQL Watch. Cả hai nhánh trước khi gộp đều có mã tab nhưng thiếu điểm mở tab.


## Chuỗi QLYC mã hóa

- [x] Hỗ trợ khóa `QLYCEncrypted` trong appsettings và giải mã tương thích FCode trong bộ nhớ.
- [x] LocalDB xác nhận QLYC ưu tiên chuỗi FCode mã hóa khi cả hai khóa có giá trị. Build, smoke WebView2 và publish Windows x64 vào `artifacts/publish-webview/qlyc-encrypted` đạt.

## Cấu hình và hiển thị số QLYC — 04/12/2026

- [x] Chuyển danh sách, Category và View All sang cấu hình riêng của LSCode, bỏ dropdown kết nối.
- [x] Thêm tùy chọn hiển thị phần thập phân chung cho Category và View All.
- [x] Playwright QLYC đạt 23 kiểm tra. LocalDB xác nhận cả ba truy vấn từ tệp cấu hình mẫu. Build, smoke WebView2 và publish Windows x64 vào `artifacts/publish-webview/qlyc-config` đạt.
- [x] Chuyển cấu hình sang `appsettings.json` cạnh EXE. LocalDB xác nhận cả ba truy vấn. Kiểm tra target publish tạo tệp mẫu khi thiếu và giữ tệp đã điền. Smoke WebView2 đạt và đã kiểm tra cả hai tệp trong bản publish `artifacts/publish-webview/qlyc-appsettings`.

## Bật/tắt hiệu ứng hạt và xác nhận F8 — 04/12/2026

- [x] Lưu tùy chọn hiệu ứng hạt trong cài đặt người dùng và áp dụng lên màn chào, màn tải và màn khởi động Windows.
- [x] Đặt tiêu điểm vào nút **Xóa dữ liệu** khi mở xác nhận xóa dòng bằng F8.
- [x] Playwright kiểm tra bật/tắt hiệu ứng, Enter gửi đúng một yêu cầu xóa và Esc hủy. Bộ kiểm thử .NET và smoke WebView2 đạt. Publish Windows x64 vào `artifacts/publish-webview/particle-settings-f8`.

## Đóng ứng dụng khi SQL trace hết hạn — 08/12/2026

- [x] Dọn Profiler theo chế độ best-effort khi dispose ứng dụng; trace đã bị server xóa sau thời gian khóa máy không hiện hộp lỗi và không chặn đóng cửa sổ.
- [x] Giữ nguyên chế độ báo lỗi cho nút **Dừng** Profiler trong phiên làm việc để không che mất lỗi vận hành.
- [x] TypeScript/Vite production build và 166 WebView checks đạt; publish đè Windows x64 self-contained vào `artifacts/publish-webview`, smoke trực tiếp trên EXE đạt 13/13.

## Giữ DI hoạt động khi dọn Profiler lỗi — 04/12/2026

- [x] Xác định lỗi do `ServiceProvider.DisposeAsync` bắt đầu dispose trước khi `DeveloperTools` báo lỗi dọn trace, sau đó cửa sổ bị giữ lại với provider đã hủy.
- [x] Dọn Profiler qua command hiện có khi provider còn hoạt động; chỉ dispose provider sau khi dọn thành công.
- [x] Merge `origin/main`, build giao diện production, đạt 169 Core checks, 165 WebView checks và 13/13 smoke checks; publish đè bản Windows vào `artifacts/publish-webview`.


## Hiệu ứng nền màn chào — 03/12/2026

- [x] Đối chiếu clip, thêm trường hạt Canvas 2D theo con trỏ và giữ nút thao tác tại màn chào.
- [x] Playwright đạt kiểm tra vệt chuyển động, giảm chuyển động, bố cục 375 px và mở editor. Build, kiểm thử .NET và smoke WebView2 đạt. Publish Windows x64 vào `artifacts/publish-webview/welcome-flow`.
- [x] Nội suy luồng theo khung hình và thêm hiệu ứng ở màn khởi động WPF lẫn màn tải WebView.
- [x] Kiểm thử lớp hạt WPF với điểm chuột giả lập, kiểm thử Playwright cho màn tải và màn chào, chạy bộ .NET và smoke WebView2. Publish Windows x64 vào `artifacts/publish-webview/startup-flow`.

## Giao diện thành phố 3D — lịch sử ngày 03/12/2026 (đã gỡ)

- [x] Chốt ô bật/tắt và lựa chọn thành phố trong Cài đặt. Đặt cảnh ở màn chào để vùng soạn thảo và công cụ vẫn dành cho công việc.
- [x] Hoàn thiện hai cảnh Three.js, chuyển động xe, giảm chuyển động và xử lý vòng đời WebGL.
- [x] Đối soát lưu cài đặt native, 168 kiểm tra WebView và 169 kiểm tra Core. Smoke WebView2 đạt.
- [x] Playwright đạt 11 kiểm tra, gồm chuyển động trong cả hai cảnh, giảm chuyển động, xử lý mất WebGL và bố cục 375 px. Đối chiếu ảnh chụp và chạy lại smoke từ EXE Windows x64 trong `artifacts/publish-webview/city-theme` với cấu hình mẫu bật cảnh Đà Lạt.

## Generate Update và xem source ERP — 03/12/2026

- [x] So sánh mở rộng form hiện có với dựng lại màn hình. Giữ control LSCode, tách ba cột ở màn rộng và xếp dọc ở màn hẹp.
- [x] Chỉnh luồng soạn, lưu, sinh gói và thông báo Generate Update.
- [x] Đối chiếu FcodeViewer, chỉnh Làm mới web.config, GoTo Tag/Detail và nút thông tin source.
- [x] Đối chiếu HTML/CSS mẫu, chỉnh Break, toolbar Green và thứ tự nhóm Dir.
- [x] Cập nhật sáu nhãn toolbar Grid/Dir và dấu phân cách riêng cho lệnh Separate.
- [x] Đối chiếu bố cục Dir với XML và ảnh FAST, xử lý footer Break, nhãn cột tiền và đường phân cách nhóm tổng.
- [x] Đối soát độc lập, sửa nhóm query trong GoTo và cập nhật smoke theo tiêu đề sửa tại chỗ. Bộ Core/WebView, Playwright cho GoTo, preview và Generate Update đạt. Đo lại bố cục 375 px sau khi sửa hàng nút. Build và 13 kiểm tra smoke WebView2 trên bản publish tại `artifacts/publish-webview/erp-source-update` đạt.

## Cải thiện ghost text SQL và XML — 01/12/2026

- [x] Tái hiện `selECT` bằng fixture cũ. Xác định mã ghép đuôi từ khóa, việc chỉ trả ứng viên đầu tiên và lượt đọc snippet thừa.
- [x] Sửa kiểu chữ và độ đậm, dùng nhánh gợi ý SQL inline cục bộ, trả nhiều ứng viên và giữ thao tác Tab/Esc, snippet, Ctrl+Space.
- [x] Review độc lập, 18 kiểm tra ghost text và 9 kiểm tra IntelliSense XML trên Chrome, 228 kiểm tra WebView có LocalDB, build và 12 kiểm tra khởi động WebView2. Bản Windows x64 ở `artifacts/publish-webview/ghost-text`.

## Tải cây chức năng và mở bảng SQL — 01/12/2026

- [x] Xác định luồng Mobile khởi động trước Web, tab bảng mở sớm giữ target trống, lượt dò tên không lọc trùng với catalog và cache IntelliSense còn schema cũ sau khi chạy SQL.
- [x] Ưu tiên Web, tra cứu theo chỉ mục trong bộ nhớ, chuyển yêu cầu đọc bảng ngay khi App sẵn sàng và dùng chung một kết nối để tra khóa và đọc trang. Làm mất hiệu lực cache gợi ý theo kết nối.
- [x] Review độc lập, 226 kiểm tra WebView có SQL Server LocalDB, 6 nhóm kiểm tra Chrome có fixture, build TypeScript/Vite và 12 kiểm tra khởi động WebView2. Publish Windows x64 trong `artifacts/publish-webview/fast-table-menu` vì phiên LSCode đang chạy giữ khóa tệp ở thư mục gốc.
- [ ] Đo thời gian trên LAN với dự án ERP thật. Fixture xác nhận thứ tự request và số lần đọc bảng.

## Lưu menu, sắp xếp bảng, Generate Update và source entity — 03/12/2026

- [x] Lưu menu mới ghi `dbo.wcommand` và `dbo.command` trong cùng transaction, theo schema thật và tôn trọng default/NULL.
- [x] Nhấn tiêu đề cột ở Cấu trúc và dữ liệu để sắp xếp ASC/DESC và quay về trang đầu.
- [x] Generate Update bỏ danh sách store chung theo target, đọc đúng các store mà source menu/báo cáo gọi qua `exec`/`execute` và hiện chúng trong cây Source ERP để thêm nhanh vào SQL Object.
- [x] File Dir/Filter/Grid có bảng Thông tin source gồm loại lấy từ `wcommand.type` (`D` danh mục, `V` chứng từ, trống báo cáo), table, key và order; store chỉ hiện cho báo cáo. Bảng thu nhỏ thành icon trên toolbar và mở lại được.
- [x] Cây source menu theo `showForm` qua entity nội tuyến, entity/DOCTYPE ngoài file và form lồng nhau.
- [x] Core 169 kiểm tra, WebView 154 kiểm tra, kiểm tra Chrome chuyên biệt cho bảng thông tin source và frontend production build đạt. Fixture tích hợp ghi `dbo.command` đã được thêm; máy hiện tại không có SQL fixture ERP để chạy đối chiếu thực tế.
- [x] Windows x64 self-contained đã publish đè vào `artifacts/publish-webview`; smoke trực tiếp trên bản publish đạt 13/13. Thư mục staging không còn được sử dụng.

## Reset SQL Profiler sau lỗi kết nối — 02/12/2026

- [x] Nút tải lại sidebar chuyển sang reset khi tab SQL Profiler đang được chọn.
- [x] Backend giải phóng tham chiếu phiên cũ dù cleanup lỗi; reset bỏ qua lỗi cleanup và cho phép bắt lại bằng cấu hình hiện tại.
- [x] Giao diện dừng polling cũ, xóa dữ liệu/lỗi, khởi động trace mới và thông báo kết quả.
- [x] Frontend production build, 154 kiểm tra WebView và 13 smoke checks trên EXE đạt; đã publish đè Windows x64 self-contained vào `artifacts/publish-webview`.

## Source DROP/CREATE cho object DB — 01/12/2026

- [x] Dùng một luồng sinh script cho table, view, procedure và function từ `schema.script` và Generate Update.
- [x] Thêm kiểm tra `sysobjects`/`IsEncrypted`, `DROP` đúng loại, `GO`, comment `QUOTED_IDENTIFIER` rồi chuẩn hóa source về `CREATE`.
- [x] Bổ sung kiểm tra độc lập cho procedure, view và table; cập nhật fixture SQL hiện có từ stub/ALTER sang DROP/CREATE.
- [x] Frontend production build, 153 kiểm tra WebView và 13 smoke checks trên EXE đạt; đã publish đè bản Windows x64 self-contained vào `artifacts/publish-webview`.

## Nhóm tab theo controller — 01/12/2026

- [x] Suy ra controller từ danh sách file đã tải của từng `ControllerGroup`; tab SQL và công cụ không tham gia nhóm.
- [x] Tab nhóm có tên controller, số file và nền riêng; chỉ một nhóm mở ngang tại một thời điểm, bấm lại để thu.
- [x] Mở file từ cây tự mở đúng nhóm và cuộn thanh tab tới file active; nút hoặc menu chuột phải cho phép bỏ nhóm và nhóm lại mà không đóng file.
- [x] TypeScript/Vite production build, 151 kiểm tra WebView và 13 smoke checks đạt; đã publish đè bản Windows x64 self-contained vào `artifacts/publish-webview`.

## Chiều rộng field XML và menu mẹ độc lập — 30/11–01/12/2026

- [x] Mở rộng bộ phân tích độ rộng layout để trả đúng đoạn mask ứng với field đang chọn; editor hiển thị toàn dãy chiều rộng, đặt đoạn của field trong ngoặc vuông và tô đỏ mask đó.
- [x] Chỉ loại trừ tooltip hover tại đúng field đang có popup click; field khác vẫn hover bình thường, kể cả khi cùng file hoặc split editor.
- [x] Giữ các bản ghi `wcommand` cấp gốc dù chưa có menu con để menu mẹ mới tạo xuất hiện sau khi tải lại.
- [x] Frontend production build và Desktop Release đạt; 151 kiểm tra WebView, 167 kiểm tra Core và 12 smoke trên bản publish đạt. Đã publish Windows x64 self-contained vào `artifacts/publish-webview`.
- [ ] Kiểm tra fixture tích hợp SQL chưa chạy được trên máy hiện tại vì không có SQL Server/LocalDB khả dụng; phần kiểm tra cây menu không phụ thuộc SQL đã đạt.

## Xem trước Grid/Dir và chỉnh template GET/SET — 30/11/2026

- [x] Đối chiếu `dirpreview.js`, `dirview.js`, cấu trúc thư mục GET/SET và manifest hiện có. Chốt cả GET và SET đều được chỉnh sửa. Xem [tiêu chí nghiệm thu](SPEC.md#xem-trước-griddir-và-chỉnh-template-getset).
- [x] Cập nhật parser `XmlControllerPreview.cs`, giao diện `ControllerPreview.tsx` và fixture để phản ánh hình học, loại trường và khả năng hiển thị cột.
- [x] Cập nhật `ProjectRepository.cs`, bridge `TemplateStudioTool.cs` và giao diện Studio. Đã kiểm tra lưu, mở, xuất theo nhóm, dữ liệu mẫu trong phiên và xung đột khi tệp bị sửa từ bên ngoài.
- [x] Agent review đã đối chiếu đặc tả và rà mã sau các bản sửa. Đạt 147 kiểm tra WebView .NET, 30 kiểm tra Chromium bằng bridge mẫu. Đã xem ảnh preview Dir ở chiều rộng 375 px và cửa sổ rộng.
- [x] Frontend build đạt. Bản Windows publish vào `artifacts/publish-webview/grid-dir-studio` vì có DLL đang được sử dụng ở thư mục cha. Đã kiểm tra `LSCode.WebView.exe`, đối chiếu bundle và chạy 12 kiểm tra smoke thành công trên bản publish.

## Tốc độ cuộn chuột trong editor WebView — 03/12/2026

- [x] So sánh hộp chọn hệ số, thanh trượt và ô số. Dùng hộp chọn sẵn có trong Cài đặt để các mức dễ nhận biết, dùng bàn phím được và luôn có mức mặc định rõ ràng.
- [x] Lưu hệ số qua cấu hình người dùng và áp dụng bằng tùy chọn Monaco trong editor chính, chia đôi và xem nhanh entity.
- [x] Kiểm tra cấu hình cũ, lưu và tải lại hệ số, thao tác con lăn, Ctrl + con lăn và bố cục hẹp. Đối soát mã nguồn với đặc tả.
- [x] Publish Windows vào `artifacts/publish-webview` và kiểm tra tệp `LSCode.WebView.exe`.

## Ghost text trong editor XML và SQL — 28/11/2026

- [x] Kiểm tra nguồn gợi ý XML và SQL cùng theme Monaco. Chốt tiêu chí trong [SPEC.md](SPEC.md#ghost-text-trong-editor-xml-và-sql).
- [x] Thêm tình huống ghost text vào `scripts/test-webview-ui.mjs`. Chạy trên bản hiện tại để xác định lỗi thiếu gợi ý.
- [x] Trong `src/LSCode.Web/src/editor.tsx`, đăng ký provider inline cho XML và SQL. Lọc theo tiền tố và ngữ cảnh, kiểm tra hủy yêu cầu và ưu tiên phím Tab khi có gợi ý.
- [x] Chromium đạt 13 kiểm tra ghost text và 9 kiểm tra hồi quy IntelliSense XML bằng bridge mẫu, không phát sinh lỗi JavaScript chưa được xử lý.
- [x] Agent review kiểm tra tiêu chí nghiệm thu rồi rà chất lượng mã. Đã kiểm tra lại cách xử lý alias XML, phím Tab khi popup vừa mở và lỗi hủy thông báo trợ năng trong Monaco 0.52.2.
- [x] Build giao diện, 166 kiểm tra Core và 12 kiểm tra smoke trên bản Windows đã publish vào `artifacts/publish-webview`. Đã đối chiếu bundle publish với bản build và kiểm tra `LSCode.WebView.exe`.
- Runner tích hợp WebView build đạt nhưng dừng tại fixture SMTP loopback do hết thời gian chờ. Smoke trên bản publish và hai lượt Chromium đã chạy riêng.

## IntelliSense trong editor XML theo FcodeViewer — 28/11/2026

Tiêu chí nghiệm thu nằm trong [SPEC.md](SPEC.md#intellisense-trong-editor-xml-theo-fcodeviewer). Luồng FcodeViewer dùng `EditorViewer` và `AutoCompleteSrc` của `fcontrol`. Khảo sát tĩnh đã xác nhận lựa chọn nhóm XML, SQL, JavaScript, CSS theo vị trí và gợi ý theo tiền tố trong `setStyleAutoComplete` và `iWY9HHEk9I`. `InitField` lấy field trực tiếp từ XML; `InitAutocomplete` nhận dữ liệu từ các danh mục gợi ý.

- [x] So sánh điểm mở editor và luồng autocomplete của FcodeViewer với `xmlLanguage.ts`, `editor.tsx`, `XmlTools` và nguồn snippet trong LSCode.
- [x] Nối Monaco với `xml.complete`, tách markup và các vùng nhúng trong `FastXmlCompletion`, kết hợp danh mục Fcode và mục dự phòng. SQL nhận metadata kết nối tương ứng với tài liệu.
- [x] Rà luồng chèn khi có sẵn dấu `>` hoặc dấu `:` của CSS, giữ dấu nháy quanh giá trị, chọn tên field trong layout và bỏ phản hồi đã hủy. Ghi phạm vi điều khiển ngôn ngữ thủ công, cửa sổ sửa snippet và bộ sinh cấu trúc đặc thù Fcode trong đặc tả.
- [x] Build frontend đạt. Chromium đạt 9 kiểm tra IntelliSense. Kiểm tra hồi quy đạt 4 kiểm tra panel XML, 15 kiểm tra F12 entity và 19 kiểm tra QLYC. Runner .NET đạt 166 kiểm tra Core và 209 kiểm tra WebView, gồm bridge IntelliSense với danh mục Fcode cài cục bộ và metadata cột trên SQL Server fixture.
- [x] Publish Windows vào `artifacts/publish-webview/xml-intellisense`. Đã kiểm tra `LSCode.WebView.exe`, tài nguyên dự phòng và 12 kiểm tra smoke trên bản publish. Thư mục con cho phép bàn giao khi phiên LSCode đang mở giữ file ở thư mục cha.
## Tích hợp Codex bằng tài khoản ChatGPT — 28/11/2026

- [x] Dò Codex CLI từ PATH, biến `LSCODE_CODEX_PATH` hoặc thư mục cài Codex Desktop; đọc trạng thái đăng nhập ChatGPT mà không truy cập token.
- [x] Thêm lệnh `codex.status`, `codex.login`, `codex.chat`; chạy `codex exec` với sandbox chỉ đọc, hỗ trợ hủy tiến trình và tiếp tục thread.
- [x] Thêm biểu tượng Codex vào thanh điều hướng, phím `Ctrl+Alt+I`, cửa sổ đăng nhập/chat, ngữ cảnh file hiện tại, sao chép phản hồi và cuộc trò chuyện mới.
- [x] Production build React/Vite đạt; 133 WebView checks gồm hỏi mới/tiếp tục thread thật, 156 Core checks và 12 smoke WebView2 đạt; đã publish đè bản Windows x64 self-contained.
- [ ] Nghiệm thu luồng đăng nhập trên một máy chưa từng đăng nhập Codex; máy phát triển hiện đã đăng nhập bằng ChatGPT.
- [ ] Giai đoạn sau: hiển thị phản hồi theo luồng và cho người dùng duyệt diff trước khi áp dụng thay đổi source.
- [x] Thêm Xóa file vào menu cây nguồn ERP, xác nhận đường dẫn và cập nhật cây sau khi xóa.

- [x] Dynamic Template Studio tải các template trong manifest và tệp template hợp lệ chưa đăng ký trong thư mục `templates`. Kiểm tra mở, lưu và mở lại sau khi đổi mã template.
- [x] Studio dùng thẻ thông báo, hộp xác nhận và hộp nhập mã template nội bộ của LSCode.
- [x] Studio chỉ vị trí lỗi lưu và cho nhảy đến chỗ sửa. Thuộc tính template ở dưới danh sách bảng. Chọn cả dòng field để mở thuộc tính phía trên lưới.
- [x] Studio tự lưu sau khi ngừng nhập và vẫn cho sửa trong lúc ghi. Đổi tên cạnh tên bảng hoặc field và có ví dụ JSONPath trong ô From.

## Bổ sung thao tác Dynamic Template Studio — 18/12/2026

- [x] Xác định trạng thái thiếu manifest trong luồng Mở. Tạo an toàn trong thư mục đã chọn và đọc lại template có sẵn.
- [x] Dùng lịch sử chỉnh sửa và cơ chế lưu project cho thao tác xóa. Kiểm tra file template trên đĩa, field có quan hệ và phiên mở lại từ bản nháp sau lỗi lưu.
- [x] Dùng cùng quy tắc suy kiểu SQL cho nhập field từ JSON và đề xuất bảng từ dữ liệu mẫu. Hiển thị lỗi và kết quả xem trước trong màn Thiết kế.
- [x] Chạy `--studio-kinds-regression` và `--studio-discovery-regression` bằng Chromium. Hai bộ .NET đạt 237 kiểm tra WebView và 169 kiểm tra Core. Build giao diện, publish Windows x64 vào `artifacts/publish-webview-staging` và chạy smoke đạt trực tiếp từ EXE staging với hồ sơ thử riêng.

### Bố cục thuộc tính và nhập JSON hai chiều — 18/12/2026

- [x] Chuyển thuộc tính bảng sang cột trái. Giữ vùng thuộc tính field và tách phần cuộn danh sách field ở bố cục hai cột.
- [x] Đọc đoạn thuộc tính chứa mảng và xem trước From trước khi thêm field bằng đường dẫn theo từng bản ghi.
- [x] Cho dán JSON runtime tại **JSON Preview**. Kiểm tra qua bộ đọc template, ánh xạ sang thiết kế, xác nhận thay cấu hình và ghi vào lịch sử chỉnh sửa.
- [x] Chạy hai luồng hồi quy Studio trên Chromium, gồm kiểm tra vùng thuộc tính đứng yên khi cuộn và đổi từ JSON sang Thiết kế. Đạt 242 kiểm tra WebView, 169 kiểm tra Core và smoke trực tiếp trên EXE Windows staging.

### Hồi quy Chromium sau khi hợp nhất Sub-Main

- [x] Bổ sung loại menu vào fixture Generate Update. Kiểm tra cả nút **Tìm thêm** cho menu D/V và lượt dò tự động cho báo cáo.
- [x] Kiểm tra mở dự án tải kết nối một lần để đọc đơn vị cơ sở, rồi chỉ tải menu và danh sách DB khi mở các panel tương ứng. Fixture danh sách DB dùng cùng cấu trúc cột với bridge và tra tên đầy đủ ở tooltip.
- [x] Bỏ điều kiện chờ dò cây Source ERP khi tạo gói. Hồi quy Chromium kiểm tra gửi File Path đã chọn trong lúc lượt dò mở rộng chưa hoàn tất và giữ nút hoạt động khi tự dò source báo cáo.

## Cập nhật hotfix cùng phiên bản kể từ 1.1.9

- [x] Đóng dấu bản dựng trong EXE, manifest portable, bộ cài và nhãn asset release.
- [x] So sánh bản dựng trong bước tìm gói và bước áp dụng. Giữ luồng xác nhận cài và kiểm tra SHA-256.
- [x] Bổ sung ca kiểm thử nhận hotfix khi bản dựng tăng, từ chối gói bằng hoặc thấp hơn và hiển thị bản dựng trên Cài đặt.

## Đóng gói danh mục JavaScript của View XML

- [x] Đưa toàn bộ `viewsrcsnippet.xml` vào tài nguyên publish và bổ sung fallback sau danh mục FCode cục bộ.
- [x] Bổ sung ca kiểm thử bridge `xml.complete` cho `cl` trong khối JavaScript của View XML.

## Nâng cấp QLYC — 27/11/2026

Tiêu chí nghiệm thu nằm trong [SPEC.md](SPEC.md#nâng-cấp-qlyc--27112026). Khảo sát tĩnh `FcodeViewer/FCodeViewer/clsAction.cs` xác nhận điểm mở `frmQLCV`. Lớp triển khai nằm tại `fcontrol/fcontrol/frmQLCV.cs` trong cùng cây mã nguồn Fcode. Khi đổi dòng, form tải chi tiết từ `dbo.nbctdaumuc` theo `stt_rec` và ghép với `dbo.nbdsdaumuclt` theo `ma_daumuc`. LSCode triển khai phần xem đầu mục. Form Fcode còn có luồng chỉnh sửa và ghi theo quyền riêng.

- [x] Đối chiếu luồng mở QLYC, đồng bộ tên người dùng và cấu trúc bảng thống kê trong LSCode với yêu cầu và ảnh tham chiếu.
- [x] Dùng `StandardCatalogUser` để điền ô **Người xử lý** trong `src/LSCode.Web/src/features/RequestTracking.tsx`. Giữ nguồn của danh sách khi chuyển sang thống kê và ẩn bộ chọn kết nối ở chế độ thống kê.
- [x] Tính dòng tổng từ các giá trị nhân viên trong từng nhóm của lưới thống kê. Giữ dòng tổng ở cuối nhóm khi sắp xếp và đưa các ô của dòng tổng vào vùng sao chép.
- [x] Nối dòng yêu cầu được chọn với truy vấn Category qua bridge và `src/LSCode.Infrastructure/RequestTracking.cs`. Đối chiếu tên cột và khóa với Fcode. Tải lại Category khi làm mới danh sách và bỏ kết quả từ yêu cầu đã bỏ chọn.
- [x] TypeScript/Vite production build và build .NET Desktop Release đạt. Bộ kiểm tra .NET WebView đạt 195 kiểm tra, gồm dữ liệu SQL Server cục bộ cho đầu mục đã gán và chưa gán, cùng phép thử giữ tên đồng bộ khi lưu lại thiết lập cũ. Smoke WebView2 đạt 12 kiểm tra khởi động và các luồng cơ bản.
- [x] Chromium đạt 19 kiểm tra với `--request-tracking-regression` trong `scripts/test-webview-ui.mjs`. Kiểm tra tên đồng bộ, giữ nguồn kết nối, số liệu tổng, sao chép, lỗi và tải lại Category, phản hồi đến muộn, cùng cuộn ở cửa sổ 375×320. Đã xem ảnh hai chế độ ở màn rộng và 375 px.
- [x] Rà diff giao diện, bridge và truy vấn. Đã sửa tải lại Category khi trùng mã yêu cầu, đọc cờ chọn theo kiểu dữ liệu cũ và giữ độ chính xác khi cộng số thập phân. Bốn kiểm tra trực tiếp hàm cộng gồm số nguyên vượt giới hạn an toàn JavaScript, số lượng bốn chữ số thập phân, số âm và dữ liệu trống.
- [ ] Nghiệm thu thêm trên kết nối QLYC triển khai thực tế. Các kiểm tra đã dùng dữ liệu mẫu trên trình duyệt hoặc cơ sở dữ liệu SQL cục bộ dành cho kiểm thử.

## Cập nhật từ nhánh Old-Man

- [x] Hiển thị phiên bản Source Collection thành cây phân hệ/phiên bản theo folder mẹ/con, mở/đóng từng nhánh, tăng chiều rộng vùng chọn, sắp phiên bản mới trước và loại folder `ZZZ`.

- [x] Dò source form được gọi từ Main và controller. Kiểm tra bằng fixture có hai form con, lời gọi lồng và vòng tham chiếu.

- [x] Giới hạn vùng bấm đóng entity vào editor. Esc đóng từng pop-up và thanh công cụ vẫn hoạt động.

- [x] Bấm nền để đóng từng pop-up entity theo thứ tự mở gần nhất.

- [x] Thêm dấu nhận diện UTF-8 vào CSV xuất từ kết quả SQL.

- [x] Đặt biểu tượng bánh răng mở trang Phím tắt trên tiêu đề Bảng lệnh.

- [x] Thêm lối mở trang Phím tắt từ Bảng lệnh và lưu cấu hình cá nhân vào file DPAPI riêng.

- [x] Dùng thao tác F3 khi nhấp mã menu Web trong cây hoặc kết quả tìm kiếm.

- [x] Bổ sung tìm chức năng theo Main từ dữ liệu menu đã tải.

- [x] Bỏ số dòng ảnh hưởng âm và chọn tab dưới theo tập kết quả sau F5.
- [x] Đổi thông báo số dòng ảnh hưởng thành câu thành công tiếng Việt: **Thực hiện lệnh thành công, đã thay đổi N dòng.**
- [x] Giữ đủ SQL Profiler dài khi sao chép; loại bỏ NUL phân khối và kiểm tra Ctrl+A/C với fixture 112 dòng.
- [x] Thêm cột **ID** vào SQL Profiler từ tên ứng dụng kết nối và giữ thao tác chọn/sao chép đúng cột SQL.

## Phân luồng lỗi SQL và entity — 26/11/2026

- [x] Gắn nguồn marker `sql`/`xml` vào diagnostic; banner phía trên editor chỉ nhận lỗi XML/DTD.
- [x] Khi F5 lỗi, lưu thông báo vào kết quả của tab SQL, tự mở **Thông báo** bên dưới và vẫn giữ vị trí trong **Vấn đề**.
- [x] TypeScript/Vite production build đạt; Chrome `--sql-error-routing-regression` đạt 6 kiểm tra, đồng thời các regression SQL thành công, controller entity và menu đều đạt.

## Thông báo F5 cho lệnh SQL không có tập kết quả — 26/11/2026

- [x] Khi F5 chạy thành công `CREATE/ALTER PROCEDURE` hoặc lệnh SQL khác không trả bảng, tự chuyển sang tab **Thông báo**.
- [x] Giữ thông báo thật từ SQL Server; nếu server không trả nội dung, hiện **Các lệnh đã được thực hiện thành công.**
- [x] TypeScript/Vite production build đạt; Chrome fixture riêng đạt 5 kiểm tra, gồm F5 store, câu tiếng Việt và SELECT vẫn ở tab Kết quả.

### Màu thông báo SQL — 01/12/2026

- [x] Gắn trạng thái lỗi vào kết quả từng tab và dùng màu theo chủ đề cho xác nhận hoàn tất, nội dung thông tin và lỗi.
- [x] Build TypeScript/Vite và chạy 15 kiểm tra Chrome với dữ liệu mẫu, gồm ba màu chữ. Publish Windows x64 trong `artifacts/publish-webview/sql-message-colors` vì phiên LSCode đang chạy giữ khóa tệp ở thư mục gốc.

- [x] Khi lưu hoặc lưu thành tệp XML, dùng UTF-8 có BOM. Cập nhật khai báo encoding nếu có.

- [x] Tách tải kết nối khỏi mở dự án. SQL chưa chọn kết nối riêng chờ App của dự án trước khi chạy. Hai lệnh Close trong Lịch sử chỉ xóa lịch sử, còn đóng cửa sổ dọn phiên khôi phục sau khi xử lý tab chưa lưu.

- [x] Khi lọc bảng có chuỗi vượt giới hạn hiển thị, vẫn trả dòng và các cột còn lại. Trang có dữ liệu rút gọn được đánh dấu chỉ đọc và chặn xuất INSERT.

- [x] Chèn snippet SQL giữ nguyên ký tự trong tên thủ tục và giá trị tham số. Kiểm tra bằng bộ phân tích snippet của Monaco với mẫu thủ tục phân kỳ và snippet nhập nhanh.

- [x] SQL Profiler dùng tài khoản thu riêng mặc định. Trong cây ERP và kết quả lọc menu, nhấp tên một lần để chọn và nhấp đúp để tải cây controller; nhấp Menu ID để mở tệp chính.

## Phân loại nút và tùy chỉnh màu

- [x] Đối chiếu component WebView, style WPF và luồng lưu theme. Ghi [đề xuất triển khai](docs/specifications/BUTTON-THEME.vi.md).
- [ ] Kiểm kê nút theo màn và thống nhất variant.
- [x] Thêm token cho năm loại, lưu cấu hình màu theo theme và xem trước trong Settings WebView.
- [ ] Chuyển các màn theo đợt, kiểm tra theme và bàn phím, sau đó ánh xạ sang WPF.

## Phân trang Cấu trúc và dữ liệu, tìm nội dung tệp — 22/11/2026

- [x] Đọc theo trang SQL, giới hạn dung lượng từng trang và dựng hàng theo vùng đang xem. Chuyển trang giữ bộ lọc của lần chạy, và khóa nút chuyển trang trong lúc có bản sửa chưa lưu.
- [x] Tìm nội dung ngay khi nhập ở thanh bên trái, hủy yêu cầu cũ và trả về vị trí khớp đầu tiên của mỗi tệp.
- [x] Luồng hiện tại tìm theo tên tệp, theo nội dung hoặc kết hợp sau khi nhấn Enter hay bấm Tìm. Kết quả hiện dần theo cây thư mục, giữ vị trí khớp đầu tiên của mỗi tệp.
- [x] Mặc định tìm trong Toàn dự án. Liệt kê các thư mục con trực tiếp trong AppData hoặc App_Data, bên dưới Controller hoặc Controllers. Kết quả tiếp tục hiện dần theo cây từ gốc dự án.
- [x] Chạy 173 kiểm tra WebView/.NET với LocalDB, gồm truy cập dòng 1.201, phân trang bản ghi có chuỗi dài, giữ dữ liệu binary/XML và tìm trong bộ đệm chưa lưu.
- [x] Build frontend và Desktop Release. Chạy 154 kiểm tra Core và 11 kiểm tra Chrome trên bản production, gồm phân trang và tìm kiếm ở chiều rộng 375 px. Probe màn chung ghi ba điểm ngoài hai khu vực thay đổi: nút **Mở thư mục** xuống dòng và nút tìm lệnh có vùng bấm dưới 24 px ở 375 px, nút **Chức năng** xuống dòng ở 1.440 px.
- [ ] Đo thời gian và bộ nhớ trên dữ liệu ERP thực tế. Nhánh đọc SQL Server 2008 chưa được chạy trên máy chủ phiên bản đó.

## Không chọn file khi duyệt menu ERP — 26/11/2026

- [x] Nhấp tên menu chỉ chuyển sang File và mở cây controller, không tô/chọn Main hoặc file editor đang active từ trước; tab editor và dữ liệu chưa lưu được giữ nguyên.
- [x] Bấm mã menu vẫn mở và chọn Main; khi người dùng mở một file trong cây, lựa chọn file hoạt động lại bình thường.
- [x] TypeScript/Vite production build đạt; Chrome `--menu-regression` đạt 13 kiểm tra và `--controller-diagnostics-regression` đạt 7 kiểm tra. Bộ UI tổng quát hiện dừng trước phạm vi này tại locator cũ **Chạy F5**.

## Tạo menu cùng cấp từ menu đang chọn — 25/11/2026

- [x] Đọc `wmenu_id` và `wmenu_id0` thực tế của menu đang chọn trong `dbo.wcommand`, không suy diễn mã cha từ hai đoạn đầu.
- [x] Khi nhấn **Thêm mới**, giữ mã cha và tăng hậu tố số cuối của mã cây, giữ số 0 đầu; bỏ qua mã đã tồn tại và giữ luồng cũ cho mã không có hậu tố số.
- [x] TypeScript/Vite production build, 114 WebView checks và Chrome `--menu-regression` 11 kiểm tra đạt. Kiểm tra tích hợp SQL đã được bổ sung nhưng chưa chạy vì máy hiện tại không có SQL instance cục bộ; chưa nghiệm thu trên SYS ERP thật.

## Giữ trạng thái và làm mới cây menu ERP — 25/11/2026

- [x] Nhấp đúp tên menu tải controller/diagnostics và chuyển sang tab File; component cây Chức năng vẫn giữ state để khi quay lại, các nhánh cha đang mở không bị reset.
- [x] Tô nền và in đậm toàn bộ dòng menu đang chọn, gồm cả tên và mã menu.
- [x] Thêm **Làm mới menu** vào menu chuột phải, gọi lại `project.commands` với `refresh: true`, giữ nhánh mở và lựa chọn nếu menu vẫn tồn tại.
- [x] TypeScript/Vite production build và .NET build sạch; Chrome fixture `--menu-regression` đạt 11 kiểm tra, gồm chuyển sang File, quay lại giữ cây/dòng chọn và refresh menu.

## Menu Tập lệnh bằng chuột phải — 23/11/2026

- [x] Nhấp chuột phải trên bề mặt dữ liệu của tab Cấu trúc và dữ liệu mở đúng menu Tập lệnh hiện có với đủ bốn thao tác: thêm key vào SQL Data, tạo bảng, INSERT kết quả hiện tại và xóa bảng.
- [x] Dùng chung một popover cho nút toolbar và vị trí con trỏ; giữ menu riêng của danh sách cột và không chặn menu soạn thảo khi người dùng đang nhập trong ô.
- [x] Thêm thao tác đóng băng đến cột đang chọn vào menu toolbar và menu chuột phải. Lưới đo chiều rộng thực tế, giữ cột số dòng cùng mọi cột từ đầu đến cột đích khi cuộn ngang; chọn lại thao tác sẽ bỏ đóng băng.
- [x] TypeScript typecheck và production build đạt. Chrome fixture `--table-regression` đạt 9 kiểm tra, gồm cuộn ngang thật, bật/tắt từ toolbar và menu chuột phải; không publish theo yêu cầu.

## Tự chạy SQL Profiler — 20/11/2026

- [x] Đối chiếu thao tác mở Profiler từ editor của FSD Studio và xác định thông tin lấy từ kết nối hiện tại.
- [x] Điền bộ lọc database, nạp cấu hình SSMS, tự khởi động và giữ luồng chọn `PROFILER.EXE`.
- [x] Kiểm tra chọn executable và tự chạy trên giao diện bằng fixture. Thu sự kiện thật và xác nhận dọn phiên Extended Events trên SQL Server LocalDB. Chạy smoke WebView2 và publish Windows x64.
- [x] Xử lý máy chủ SQL2014 từ chối Extended Events của tài khoản dự án. Kiểm tra SQL Trace tích hợp bằng truy vấn fixture trên LocalDB và xác nhận mở, đọc, đóng phiên đã lọc trên máy chủ tương ứng.
- [x] Sửa lỗi SQL Server 2008 `Incorrect syntax near 'THROW'`: tự chọn SQL Trace cho version 10.x, đổi batch sang `RAISERROR + RETURN` và kiểm tra bằng parser T-SQL 100 trong bộ 109 WebView checks.
- [x] Sửa lỗi `You do not have permission to run 'SP_TRACE_CREATE'` trên instance SQL2008 chuẩn bằng cách tự dùng tài khoản Profiler riêng thay cho tài khoản dự án; không đưa mật khẩu qua bridge hoặc UI.

## Sao chép đầy đủ và đánh dấu lỗi SQL Profiler — 26/11/2026

- [x] Nhấp một lần chỉ chọn/xem SQL; nhấp đúp ô SQL mới sao chép chuỗi đầy đủ và hiện toast **Đã sao chép SQL.**
- [x] Thu `RPC:Starting`, `SQL:BatchStarting` và `User Error Message` ở SQL Trace; thu các sự kiện starting và `error_reported` tương ứng ở Extended Events.
- [x] Ghép lỗi severity từ 11 với câu SQL cùng phiên: tô nền câu SQL gây lỗi, đặt dòng thông báo chữ đỏ ngay sau; cảnh báo severity dưới 11 không tô đỏ.
- [ ] Smoke với một câu SQL lỗi trên instance ERP thật; kiểm chứng tự động hiện dùng fixture không chứa dữ liệu khách hàng.
- [x] Giữ dữ liệu đã thu khi Dừng rồi Chạy lại và kiểm tra sự kiện của phiên mới được nối vào lưới.
- [x] Tự thu gọn panel dưới khi mở hoặc chọn tab XML, giữ nguyên dữ liệu và cho phép mở lại.
- [ ] Smoke phiên thu thật trên instance SQL Server 2008 của người dùng sau khi cài bản publish mới.

## Đồng bộ dự án theo FSD Studio — 20/11/2026

- [x] Đối chiếu nút đồng bộ, nguồn `CurrUser` và danh mục QLYC với bản FSD Studio trên máy.
- [x] Bổ sung đọc `CurrUser` từ cấu hình FSD Studio, thử điểm kết nối dự phòng và làm mới profile đang sử dụng.
- [x] Kiểm tra đọc danh mục thật và lập kế hoạch trong bộ nhớ. Kiểm tra UI bằng fixture, chạy smoke WebView2 và publish Windows x64.

## Tạo danh mục ERP từ khảo sát Create List — 19/11/2026

- [x] Đọc luồng cấu hình, các bước master/detail và điểm xuất source của Fcode.
- [x] Bổ sung chế độ sinh source vào lệnh **Tạo danh mục**. Dùng controller mẫu của dự án để mang theo cấu trúc đúng phiên bản.
- [x] Nối dò file, ánh xạ controller/bảng/cột, xem trước từng file và xuất cả gói vào thư mục mới.
- [x] Nghiệm thu bằng fixture Main/Dir/Grid/Filter, kể cả bảng detail, tên trùng và mẫu thay đổi sau khi xem trước.
- [x] Chuẩn hóa mẫu đầu vào Tạo từ mô tả và quy tắc sinh `char(16)`, `nvarchar(128)`, `int`, `numeric(19,5)`, `char(1)`; cho phép duyệt/sửa trước khi tạo.
- [x] Cố định thanh chế độ và thanh hành động, chuyển bảng sang vùng cuộn 300 px, thay select/thông báo/xác nhận hệ thống bằng component LSCode.
- [x] Kiểm tra production build và Chrome fixture ở desktop/375 px: quy tắc 7 trường, dropdown nổi, thanh cố định, xác nhận nội bộ và không tràn viewport.
- [ ] Chạy gói sinh ra trên dự án ERP thử nghiệm và đối chiếu mẫu PageMetadata/ASPX theo phiên bản.
- [ ] Nếu cần mở rộng theo Fcode, bổ sung chọn cột từ schema, cấu hình bố cục Grid/Dir/Filter, mẫu Import và bước đăng ký page/menu.

## Thiết kế lại form Menu ERP — 19/11/2026

- [x] Đổi bố cục form và panel kiểm tra, gom nút lên thanh trên.
- [x] Nối từng bảng Dir master/detail với công cụ Cấu trúc và dữ liệu trên App DB.
- [x] Tách tải bản ghi và tài nguyên, kiểm tra NULL trong transaction tạo menu.
- [x] Khi lưu menu mới, ghi thêm `dbo.command` trong cùng transaction và dùng thông báo custom. Kiểm thử TDD ca lưu thành công và rollback trên LocalDB (02/12/2026).
- [ ] Đo thời gian mở F3 và xác nhận giao diện trên WebView2 với dự án ERP thật.

## Làm mới bảng, xuất INSERT và báo lỗi — 19/11/2026

- [x] Nối thao tác SQL và lưu Thiết kế danh mục với việc làm mới danh sách bảng theo kết nối. Giữ kết quả đọc đầu tiên khi cập nhật tên tab.
- [x] Xuất kiểu ngày theo metadata cột trong menu Tập lệnh và dùng thẻ thông báo nổi cho lỗi SQL và lỗi tra cứu bảng.
- [x] Build frontend và chạy 160 kiểm tra .NET, gồm tạo bảng trên SQL Server cục bộ và chạy lại INSERT trong phiên dùng `DATEFORMAT mdy`.
- [x] Chạy kiểm thử Chrome `--table-regression` với dữ liệu mẫu. Bảng mới tải cột và dữ liệu ngay lần đầu. Thẻ lỗi giữ nguyên vị trí vùng làm việc và vừa chiều rộng 375 px.
- [ ] Bộ kiểm thử Chrome đầy đủ dừng ở bước kiểm tra thứ tự dự án theo lần truy cập gần nhất, trước nhóm kiểm tra Cấu trúc và dữ liệu.

- [x] Sửa gợi ý SQL cho tham số procedure và bảng tạm. Kiểm tra bằng fixture `ALTER PROC` trong bộ Core và build frontend.

## Toast, snippet nhanh và lịch sử — 18/11/2026

- [x] Thay thông báo trạng thái/lỗi và xác nhận xóa dòng trong Cấu trúc và dữ liệu bằng component LSCode; toast nổi không đẩy lưới hoặc toolbar.
- [x] Đặt WHERE và ORDER BY cùng hàng theo tỷ lệ 70/30, tự chuyển thành một cột khi chiều rộng dưới 900 px.
- [x] Đăng ký snippet người dùng có khóa `/...` với Monaco SQL; gõ khóa sẽ mở gợi ý, Enter/Tab chèn nội dung và giữ vị trí caret.
- [x] Xóa lịch sử theo kiểu optimistic, gom các thao tác trong 140 ms và gửi `project.history.removeMany` để mỗi nhóm chỉ đọc/ghi file lịch sử một lần.
- [x] Kiểm tra frontend production build và build WebView Tests; còn nghiệm thu trực quan toast/theme và độ trễ trên lịch sử dự án lớn thực tế.

## Lưu thay đổi trên lưới dữ liệu

- [x] Cập nhật viền vùng chọn riêng để tránh dựng lại các hàng khi kéo.
- [x] Lưu chỉnh sửa và dòng mới theo lô bằng Lưu hoặc Ctrl+S. Kiểm tra trùng khóa bằng ràng buộc SQL Server và khôi phục ô khóa dòng lỗi.

## Đồng nhất lưới Cấu trúc và dữ liệu với kết quả SQL — 17/11/2026

- [x] Đồng nhất hình thức ô, hàng, header, vùng chọn và thanh cuộn với lưới kết quả SQL.
- [x] Cho chọn vùng bằng kéo chuột, chọn cả dòng/cột/toàn bảng và Ctrl+C sao chép TSV.
- [x] Bấm một lần chỉ chọn ô; phím mũi tên/Tab di chuyển ô đang chọn; chỉ nhấp đúp hoặc F2 mới mở ô nhập liệu.
- [x] Đưa menu Tập lệnh lên top-layer, tự lật lên khi thiếu chỗ và không bị toolbar cắt.
- [ ] Nghiệm thu thao tác cập nhật trên database ERP sao lưu có đủ quyền ghi.

## Lưới dữ liệu và script menu ERP — 17/11/2026

- [x] Gộp Cấu trúc và dữ liệu thành một màn dữ liệu; bỏ nút chuyển Dữ liệu/Cấu trúc.
- [x] Cho lưới dữ liệu kéo chọn vùng, Ctrl+C, nhấp đúp/F2 để sửa ô và Enter để lưu.
- [x] Sửa dropdown database thành popover nổi, hiển thị App/Sys và cho Ctrl+Alt+D đổi target của tab bảng.
- [x] Đưa Ctrl+D vào menu Tập lệnh; giữ script tạo bảng và bổ sung script xóa bảng.
- [x] Chọn menu ERP chỉ dựng cây controller; F12 và menu chuột phải sinh script INSERT `wcommand` + `command`.
- [x] Đồng bộ định dạng `smalldatetime` và `datetime` trong script INSERT của Menu ERP với script từ lưới dữ liệu (03/12/2026).
- [x] Áp dụng cùng định dạng cho INSERT do Generate Update sinh từ SQL Data (03/12/2026).
- [ ] Nghiệm thu thao tác ghi trên một database ERP sao lưu có đủ quyền; kiểm thử tự động chỉ dùng fixture cục bộ.

## Thời gian chạy query — 17/11/2026

- [x] Bắt đầu đếm từ lúc gửi `sql.execute`, cập nhật chỉ báo ở thanh Kết quả mỗi 100 ms.
- [x] Khi thành công, dùng `durationMs` do SQL runner trả về; khi lỗi hoặc dừng, giữ thời gian đã trôi qua phía giao diện.
- [x] Khôi phục thời gian theo result của từng tab khi đổi tab và không hiển thị sai thời gian của query chạy ở tab khác.
- [x] Giữ chỉ báo gọn, dùng số tabular và không làm tràn thanh Kết quả ở màn hẹp.

## Viền nhận diện cửa sổ — 17/11/2026

- [x] Thêm viền 1 px quanh toàn bộ cửa sổ WebView không chrome, không thay đổi kích thước tổng thể nhờ `box-sizing: border-box`.
- [x] Dùng token riêng cho Light, Dark và High Contrast để viền đủ rõ khi nhiều cửa sổ chồng lên nhau.

## Phím tắt, kéo thả file và tên Generate Update — 17/11/2026

- [x] Chuẩn hóa phím số theo `KeyboardEvent.code` để Ctrl+Shift+4 không bị đọc thành Ctrl+Shift+$.
- [x] Đổi nhãn người dùng từ Advance Note thành Generate Update, giữ ID nội bộ và định dạng XML để tương thích dữ liệu cũ.
- [x] Cho host WPF nhận file kéo từ Explorer, lọc file tồn tại và gửi danh sách sang WebView để mở bằng luồng tài liệu hiện có.
- [x] Ctrl+Shift+P focus ô tìm của bảng lệnh ngay sau khi dialog hiển thị.
- [x] Tách tab Phím tắt, thêm tìm kiếm và nhóm File, Editor, SQL, Dự án, Công cụ, Hệ thống.
- [ ] Nghiệm thu kéo thả thủ công từ Windows Explorer trên máy người dùng; build tự động chỉ xác nhận hợp đồng host/WebView và biên dịch.

## Advance Note và SQL — triển khai 17/11/2026

- [x] Ghi đặc tả nâng cấp trong `docs/guides/ADVANCE-NOTE.vi.md`, đối chiếu source hiện tại và khảo sát tĩnh Fcode.
- [ ] Đối chiếu hoàn chỉnh generator/clsScript của Fcode và fixture đầu ra; ánh xạ SQL Data của LSCode đã chốt là `bảng: WHERE`, còn cần so sánh tên/thứ tự thư mục gói với Fcode thực tế.
- [x] Bỏ timeout thực thi SQL trên toàn đường chạy, giữ hủy chủ động.
- [x] Dựng bố cục mới, nhấp đúp menu, cây lọc file, tìm file và thêm File Path; giữ XML cũ.
- [x] Triển khai Generate Update trong Infrastructure và nối WebView qua bridge hiện có.
- [x] Đổi SQL Object thành danh sách tên table/store/function và sinh DROP + CREATE từ database; đổi SQL Data thành danh sách `bảng: WHERE`, nối Ctrl+D từ Cấu trúc và dữ liệu và sinh INSERT theo bộ lọc.
- [x] Kiểm thử chức năng, resize cơ bản, gói fixture rồi build bản chạy thử.

Người dùng đã ra lệnh bắt đầu sau lượt tài liệu. Còn mở: đối chiếu hoàn chỉnh generator Fcode, fixture dữ liệu thực tế, theme/resize thủ công và query SQL thật vượt 60 giây.

## Tổ chức tài liệu

- [x] Kiểm kê tài liệu, điểm vào build và các module chính.
- [x] Cập nhật README theo luồng WebView hiện tại và lưu README cũ trong lịch sử.
- [x] Đưa tài liệu nguồn và tài liệu dự án vào đúng thư mục, cập nhật bản đồ và liên kết.
- [x] Khởi tạo hai tệp JSON và bốn thư mục cấu hình theo quy ước `.codex/`.

## Nghiệm thu sản phẩm

Các mục sau được ghi nhận trong [hướng dẫn WebView](docs/guides/WEBVIEW-RUNNING.vi.md). Xác nhận lại trên môi trường triển khai và cập nhật bằng chứng ở tài liệu tính năng tương ứng.

- [x] Gọn toolbar editor: bỏ hai nút chữ Advance Note và SQL Debug/Watch, giữ điểm mở ở thanh lối tắt/bảng lệnh, khóa nút Chạy trên một dòng và cho ô tìm/target co giãn khi resize.

- [ ] Chạy lại discovery LAN và menu/controller đặc thù bằng profile ERP thực tế.
- [ ] Xác minh quyền đọc/ghi SQL, tương thích SSMS Trace, và một phiên breakpoint SSDT trên máy chủ phù hợp.
- [ ] Nghiệm thu Crystal, dịch và bố cục Windows trên cấu hình DPI/nhiều màn hình thực tế.

## Kế hoạch menu Web/Mobile — 17/11/2026

Chi tiết và tiêu chí: [ERP-MENU-PERFORMANCE-MOBILE](docs/specifications/ERP-MENU-PERFORMANCE-MOBILE.vi.md).

- [x] Khảo sát tĩnh luồng menu LSCode và lazy load/cache/source Mobile trong Fcode; ghi giới hạn bằng chứng.
- [ ] Đo baseline từng lớp, số lượt SQL và độ trễ cold/warm.
- [x] Gộp request, cache tối đa 8 ngữ cảnh/TTL 5 phút, invalidate/refresh và trạng thái tải riêng.
- [x] Bỏ lượt metadata SQL riêng; giữ batch/quy tắc Web và kiểm chứng fixture không đổi.
- [x] Giải chuỗi tải/schema Mobile từ Fcode và tạo fixture sạch.
- [x] Tích hợp adapter `dvcommand` và lựa chọn Web/Mobile lazy-load.
- [x] Nối cây source bằng `sysid` và Generate Update; giữ F3/F12 Web không áp nhầm Mobile.
- [x] Build frontend/.NET, chạy Core/WebView checks và smoke bố cục preview.
- [ ] Đo baseline cold/warm, chạy SQL fixture và smoke trên SYS ERP thật; máy hiện tại bị chặn bởi yêu cầu mã hóa của SQL Server cục bộ.
- [x] Sửa batch Mobile dùng `RAISERROR + RETURN` thay `THROW` để tương thích SYS SQL Server/compatibility level cũ như TAVNHRM.
- [x] Kiểm tra cây Mobile song song với Web và ẩn thanh chuyển khi dự án không có mục Mobile.
# Điều hướng và gợi ý trong editor XML

- [x] Điều chỉnh Ctrl+G theo ảnh FCodeViewer, tô màu từng TAG, tách fields/views, bỏ items/text và liệt kê sự kiện, hàm JavaScript, mốc CSS trong DETAIL.

- [x] Mở rộng FileSections theo mẫu hai danh sách của Fcode: nhóm thẻ và mục con có tên/id/controller. Lấy vị trí từ nội dung đang sửa, hỗ trợ tìm nhanh, phím mũi tên, Enter, Esc và trả focus về editor.
- [x] Đăng ký Ctrl+Alt+C để mở ô lệnh riêng. Nhập `@@` rồi Enter mở QLYC. Từ QLYC, **View All** mở **Request Processing Statistics** dưới dạng bảng chỉ đọc. Hỗ trợ cấu hình `Qlcv` cũ của FCode và kết nối SQL đang mở trong LSCode; không ghi tài khoản hay danh sách nhân viên cá nhân vào mã nguồn.
- [x] Sửa lớp hiển thị tiêu đề ghim và thanh cuộn của bảng QLYC. Import Excel ghi đè theo mã và thông báo số nhân viên vừa nhập. Đã kiểm tra bằng Chromium với bảng mẫu 60 dòng, gồm trường hợp tệp chứa mã trùng.
- [x] Rà provider Monaco theo vùng XML, SQL và JavaScript. Xác nhận gợi ý biến FAST trong SQL nhúng và tên field trong chuỗi của f./g. đã chạy qua provider tách vùng, giới hạn phân tích XML 1 MB và bỏ kết quả completion khi Monaco hủy yêu cầu.
- [x] Build/publish frontend và Desktop; 155 WebView checks với SQL fixture, 146 Core checks và 12 smoke WebView2 đạt. Còn smoke trực tiếp Ctrl+Alt+C với cơ sở dữ liệu QLYC thật vì máy kiểm thử hiện không có cấu hình `HKCU\\Software\\FCoder\\Qlcv`.
- [x] Chuyển publish mặc định sang `win-x64 --self-contained true`; chạy chính EXE self-contained qua 12 smoke WebView2 để xác nhận không phụ thuộc .NET Desktop Runtime cài trên máy.
- [x] Thêm ORDER BY có gợi ý cột/ASC/DESC vào Cấu trúc và dữ liệu; F8 xóa theo khóa chính trong transaction và đọc lại lưới.
- [x] Bổ sung completion cho biến, biến bảng và bảng tạm được khai báo trong tài liệu SQL đang mở; thêm kiểm thử Core và WebView SQL fixture.

## Workspace Main, Snippet và điều hướng Table Tool — 18/11/2026

- [x] Dò fallback file ASPX trong `Main` theo tên khi link menu có thư mục ảo; giữ kiểm tra không thoát khỏi root và fixture controller.
- [x] Chuyển nhóm mẫu `ss...` sang danh sách Snippet; đưa biến session `@@...` vào nguồn snippet dùng chung cho SQL thường và SQL nhúng XML.
- [x] Thêm nút sao chép database cạnh bộ chọn kết nối của editor và Cấu trúc và dữ liệu.
- [x] Gán F5 cho tab bảng, Home/End cho dòng hiện hành và Ctrl+G Go To theo tên trường.
- [x] Sửa Go To để focus ô Tên trường khi mở và hiển thị danh sách nổi qua mép hộp thoại. Kiểm tra bằng Chrome với dữ liệu mẫu ở 1440×900 và 375×320.
- [x] Kiểm chứng production build, 153 Core checks, 158 WebView checks có SQL fixture và publish Windows x64 self-contained.
- [ ] Smoke thủ công với menu ERP thật có link chứa virtual directory và bảng có nhiều cột trên màn hình người dùng.

## Tối ưu khởi động — 19/11/2026

- [x] Hiển thị danh sách dự án trước khi tải snippet. Khi chọn dự án, bắt đầu mở dự án đồng thời với đọc bản nháp.
- [x] Ghi thời gian mở dự án bằng `startup.project` bên cạnh số đo danh sách dự án `startup.picker`.
- [ ] Đo thời gian mở nguội và mở lại trên máy người dùng.

## Xem nhanh entity XML bằng F12 — 20/11/2026

- [x] Mở callout tại vùng editor, hiện tên và đường dẫn entity thay cho modal toàn màn hình.
- [x] Trả về phạm vi `Start/Length` của giá trị entity; entity `SYSTEM` dùng đúng nội dung file đích.
- [x] Giữ ngữ cảnh khai báo của XML gốc để F12 tiếp trong entity con vẫn dò được DTD cha.
- [x] Dùng chuỗi callout cha–con: F12 trong callout giữ tổ tiên, mở popup con mới; đóng lá giữ cha, đóng cha dọn toàn bộ hậu duệ.
- [x] Bổ sung tùy chọn **Hiện toàn bộ file**, nút mở trong tab và giữ Ctrl+F12.
- [x] Khóa cuộn và tương tác chuột của màn hình nền trong khi callout mở; vẫn cho cuộn editor bên trong callout.
- [x] Kiểm chứng bằng 156 Core checks, 105 WebView checks, TypeScript/Vite production build và 14 bước regression trình duyệt chuyên biệt, gồm mở nhánh con, đóng lá và đóng cả nhánh từ cha.
- [ ] Nghiệm thu thêm trên bộ entity FAST ERP thật có chuỗi lồng sâu và file nguồn rất dài.

## Kế hoạch Check Mail

Phạm vi và tiêu chí nghiệm thu nằm trong [SPEC.md](SPEC.md#check-mail--gửi-thư-thử-qua-smtp). Đã đối chiếu package Web, component dùng chung và kiến trúc Desktop → Application → Infrastructure. Đã triển khai tab Check Mail và adapter SMTP MailKit với thời gian chờ 30 giây. Kiểm thử dùng máy chủ loopback và địa chỉ mẫu.

1. **Dựng tab công cụ.** Đăng ký lệnh trong command palette, mở tab theo yêu cầu. Dùng Button, Select và theme hiện có. Bố trí kết nối ở trên, người gửi và người nhận ở giữa, phần soạn thư và kết quả chiếm hết chiều ngang phía dưới. Đặt thứ tự Tab theo luồng nhập. Bản đầu nhập cấu hình trực tiếp và dùng được khi chưa chọn dự án.
2. **Chốt cách nhập và kiểm tra.** Dùng một lựa chọn cho STARTTLS bắt buộc, TLS ngay khi kết nối hoặc kết nối thường. Đề xuất ban đầu là STARTTLS và cổng 587. Cho sửa cổng để dùng máy chủ nội bộ. Kiểm tra host, cổng 1–65535, From và To. Tách các địa chỉ bằng dấu chấm phẩy hoặc xuống dòng. Cho phép relay không xác thực khi bỏ trống tài khoản và mật khẩu. Khi nhập mật khẩu, yêu cầu chế độ mã hóa.
3. **Nối luồng C#.** Khai báo request/response ở Contracts, command và handler MediatR ở Application, adapter SMTP bất đồng bộ ở Infrastructure. Đề xuất dùng MailKit cho hai chế độ TLS, kiểm tra tương thích với target framework trước khi thêm gói. Giữ kiểm tra chứng chỉ máy chủ. Tạo thư UTF-8 theo Text/HTML, xử lý Bcc đúng vai trò. Gắn giới hạn thời gian và hủy khi đóng tab. Rà đường ghi log bridge trước khi truyền mật khẩu.
4. **Trả kết quả tại chỗ.** Hiện bước gặp lỗi, mã phản hồi SMTP nếu có và địa chỉ bị từ chối khi xác định được. Khi mất kết nối sau khi đã chuyển nội dung nhưng chưa có xác nhận, báo chưa xác định được kết quả và để người dùng quyết định gửi lại. Không tự động gửi lại.
5. **Kiểm thử và bàn giao.** Dùng SMTP thử nghiệm cục bộ và địa chỉ thuộc example.test. Kiểm tra Text/HTML tiếng Việt, nhiều người nhận, Bcc ẩn khỏi header, lỗi cổng/chứng chỉ/mật khẩu, bấm gửi liên tiếp, đóng tab khi đang gửi và mở công cụ khi chưa chọn dự án. Kiểm tra theme sáng/tối, thu hẹp cửa sổ, điều hướng bàn phím và log đã lọc dữ liệu. Sau khi đạt tiêu chí, cập nhật hướng dẫn sử dụng và build bản chạy trực tiếp.

## Chẩn đoán khai báo controller ERP — 23/11/2026

- [x] Dùng parser XML/DTD hiện có để quét toàn bộ `.f` và `.xml` của controller qua bridge riêng, không lưu diagnostics trong cache danh sách file.
- [x] Tô đỏ đúng file lỗi trong cây và hiển thị thanh cảnh báo trên từng pane editor với thông báo, dòng, cột và đường dẫn.
- [x] Ưu tiên buffer chưa lưu, cập nhật trạng thái theo document và quét lại controller sau debounce để khai báo sửa đúng tự xóa lỗi.
- [x] Thêm fixture native cho file hợp lệ, entity thiếu, buffer đã sửa, file ngoài dự án, file không hỗ trợ và cancellation.
- [x] Chạy regression trình duyệt cho chu trình file đỏ → mở banner → thêm khai báo → tự xóa; TypeScript/Vite build đạt, 111 WebView checks và 156 Core checks đạt, 12 smoke native đạt; đã publish `artifacts/publish-webview/LSCode.WebView.exe`.
- [ ] Nghiệm thu trên controller FAST ERP thật có DTD/include nhiều tầng; phân tích hàm JavaScript ngoài entity sẽ được đặc tả riêng nếu cần.

## Debug SQL trong Profiler — 07/12/2026

- [x] Debug SQL lần đầu luôn tắt; nhấp trái chỉ đổi tạm trong phiên. Chỉ khi người dùng chọn **Luôn bật**, **Luôn tắt** hoặc **Mặc định (Tắt)** từ menu chuột phải/Cài đặt mới lưu lựa chọn cá nhân. Tùy chọn `READ UNCOMMITTED` cho SQL tools vẫn lưu riêng.
- [x] Thêm icon bật/tắt có trạng thái màu rõ ràng; bật thì F5 lỗi cú pháp/biên dịch an toàn tự chạy lại đúng batch lỗi một lần, tắt thì không replay.
- [x] Nhấp phải icon Debug mở menu **Luôn bật**, **Luôn tắt**, **Mặc định (Tắt)**; lựa chọn dùng chung cấu hình cá nhân với Cài đặt.
- [x] Giữ nút chạy lại thủ công cho câu SQL được chọn trực tiếp trong Profiler.
- [x] Hiển thị source theo dòng, tô đỏ lỗi batch; giữ tên procedure và số dòng cho lỗi bên trong store.
- [x] Ghi `BatchStartLine`, chỉ replay batch lỗi và áp dụng isolation ở cấp kết nối trong `SqlRunner`, không chèn `WITH (NOLOCK)` vào source SQL.
- [x] Kiểm chứng TypeScript/Vite production build, 169 Core checks và 166 WebView checks.
- [ ] Nghiệm thu với stored procedure ERP thật có thời gian chạy dài; đo blocking trước/sau và xác nhận chấp nhận dirty read trước khi bật tùy chọn toàn cục.

## Nguồn controller từ entity — 10/12/2026

- [x] Đọc dependency entity/DOCTYPE ngay trong lượt tải source chính khi người dùng bấm menu.
- [x] Đưa nhánh `Dir` lên trước `Filter`, `Grid`, `Lookup`, `Report` trong cây File.
- [x] Khi entity gọi controller hậu tố `Filter`, tải các controller chung tiền tố với hậu tố `Filter`, `Form`, `MultiForm`, `Grid`, `MultiGrid`, `Lookup` và đủ file `.f`/`.xml` hiện có.
- [x] Theo quan hệ ngược `CheckRelativeParameter`, `ParentController`, entity và tham chiếu controller có định danh đầy đủ để bổ sung các file lấy dữ liệu từ phiếu ngay trong lượt đầu.
- [x] Thêm fixture `zcBIPSalesOrderFilter` qua entity ngoài file, xác nhận cây source ban đầu có đủ bộ `zcBIPSalesOrderFilter/Grid/Lookup` và không cần **Tìm thêm**.
- [x] Kiểm chứng 194 WebView checks và 169 Core checks.
- [x] Đối chiếu source thật DVCIQ4: lượt source chính của `socthda.aspx`/`SVTran` trả 76 đường dẫn theo source hiện tại, có đủ `Dir`, các nhóm `SVIssue`/`SVOrder`, bốn Lookup và các file Discount Promotion liên quan.
- [x] Kiểm chứng TypeScript/Vite production build và publish đè Windows x64 self-contained vào `artifacts/publish-webview`.
- [ ] Nghiệm thu lại bằng thao tác click menu ERP thật trên bản publish mới.

## Tab nhóm controller — 11/12/2026

- [x] Hiển thị tên controller/menu và số file trên tab nhóm.
- [x] Tách file thành hàng tab phụ bên dưới khi nhóm được mở; nhấn lại để thu gọn.
- [x] Phân màu các nhóm controller và giữ menu chuột phải bỏ nhóm.
- [x] TypeScript/Vite production build đạt sau thay đổi giao diện.
- [ ] Kiểm tra trực quan trên bản publish với nhiều nhóm controller thật.

## Mở chương trình bằng Host cố định — 11/12/2026

- [x] Nút **Mở chương trình** đọc và mở trường **Web Host 2** của profile dự án đang chọn.
- [x] Click trái mở trực tiếp; click phải có **Mở chương trình** và **Mở với user mặc định**.
- [x] Thêm bánh răng lưu tài khoản mặc định mã hóa theo user Windows và dùng lại khi đăng nhập.
- [x] Tiện ích tự điền user/mật khẩu và dừng để người dùng chọn **Đơn vị** nếu trang đăng nhập có nhiều lựa chọn.
- [x] TypeScript/Vite, build .NET, 194 WebView checks và publish Windows x64 self-contained đạt.
- [x] Extension LSCode tự chọn đơn vị đầu tiên, tìm lại nút `LoginExtender_Ok`, tự bấm **Có** theo nội dung cảnh báo phiên đang dùng và thử lại mỗi 100 ms; bản 1.1.8 mô phỏng sự kiện Tab/blur sau khi điền tên đăng nhập để FAST nạp danh sách Đơn vị trước khi điền mật khẩu.

- Bổ sung nhận diện trang đăng nhập FAST mới trong bộ mở Web Host và extension. Kiểm tra bằng fixture chuyển hướng trên Chromium và publish bản Windows staging.

- Đồng bộ thư mục dò controller, hiển thị cây và chẩn đoán với Đường dẫn Mobile khi chọn menu Mobile.

Khi chưa cấu hình Đường dẫn Mobile, LSCode dò thêm App_Mobile và App_Service cùng cấp với workspace và dùng App_Data/Controllers/Mobile để tìm controller. Ưu tiên App_Mobile nếu cả hai thư mục cùng có controller Mobile.
