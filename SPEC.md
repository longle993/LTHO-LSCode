# Mục tiêu LSCode

## QLYC theo ngày duyệt

Đóng băng cột Thống kê phải giữ màu bộ phận, tổng nhóm, số lượng và tháng hiện tại.

Lưu cột đóng băng theo tên riêng cho QLYC, Xem lỗi và Thống kê. Lịch mở sát ô ngày, cho chọn tháng và nhập năm trực tiếp.

Cho đổi kích thước hai vùng danh sách và Category. Ba màn hình hỗ trợ sắp xếp, đóng băng đến cột chọn và quay lại Lệnh. Các ô ngày dùng lịch tùy chỉnh theo dd/MM/yyyy. Số lượng hiển thị phần nguyên.

Hộp Lệnh có ba thẻ QLYC, Xem lỗi và Thống kê. Danh sách yêu cầu và lỗi cho lọc theo mã dự án. Hạn hoàn thành hôm nay và ngày mai được tô đỏ. Danh sách trạng thái căn thẳng cột mã và tên, mã có nền nổi bật. Khi sửa, cho nhập khoảng ngày lập trình dự kiến và chọn đầu mục với số lượng mặc định 1, lập trình viên và tester chính của yêu cầu.

Khi lưu trạng thái hoặc chỉ sửa Category, ghi ID của người sử dụng trong Đồng bộ dự án vào `nbphyc.user_id2`. Hủy giao dịch nếu tên người dùng trống hoặc không tra được đúng một ID.

Xem lỗi dùng `dbo.nb_bcctl` theo khoảng ngày OK và dự án, lọc từng dòng theo lập trình viên và tester. Mặc định lấy lập trình viên từ đồng bộ dự án và tất cả tester. Dùng dropdown tùy chỉnh và Ctrl+E để sửa yêu cầu đang chọn. Ô số lượng nhận số nguyên, bảo toàn số lẻ của dòng chưa sửa.

Danh sách lọc theo ngày duyệt, người xử lý và nhiều mã trạng thái cách nhau bằng dấu phẩy. Người dùng có thể mở rộng vùng xem theo cửa sổ, cố định cột và lưu trạng thái cùng lựa chọn, số lượng đầu mục trong một giao dịch. Khi có xung đột trên giá trị đang sửa, ứng dụng báo tải lại.

## Decrypt SQL

- Tab luôn kết nối trực tiếp bằng tên instance, tài khoản SQL và mật khẩu. Cột trái lần lượt chứa phần đăng nhập, bộ chọn database luôn hiển thị và chỉ cho chọn sau khi kết nối, ô đối tượng SQL và danh sách đối tượng tìm thấy.
- Nút Tra cứu cùng kiểu với nút Kết nối và đổi thành biểu tượng dừng hình vuông tại cùng vị trí khi đang tra cứu.
- Tra nhiều tên object cách nhau bằng dấu phẩy. Cột phải có tiêu đề Kết quả và hiển thị mã SQL có số dòng.
- Ghi nhớ instance, username, tùy chọn tin cậy chứng chỉ, đối tượng SQL và database đã chọn. Tự chọn lại database đã nhớ sau khi đăng nhập đúng instance nếu tài khoản còn quyền truy cập. Mật khẩu chỉ dùng cho lần đăng nhập hiện tại.
- Đọc nguyên văn định nghĩa procedure, function, view và trigger của database được chọn. Kết quả từng object phân biệt đọc được, mã hóa, thiếu quyền đọc, không thấy metadata và loại chưa hỗ trợ.
- Sao chép kết quả hoặc mở trong tab SQL với đúng kết nối. Với object đã mã hóa, cho chọn tệp `.sql` gốc để xem trước và ghi rõ tên tệp làm nguồn của nội dung.

## So sánh văn bản trong tab công cụ

- Mở So sánh bằng tab công cụ như SQL Profiler. Chuyển sang tab khác rồi quay lại vẫn giữ nội dung đang so sánh.
- Hai khung nhập đặt cạnh nhau, có số dòng, hỗ trợ dán trực tiếp hoặc chọn tệp riêng từng bên. Đường dẫn tệp có thể nhập trực tiếp.
- Nút So sánh hoặc Ctrl+E dùng lại vùng hai khung để hiển thị khác biệt. Thanh cuối hiện tổng số dòng khác biệt và số dòng sửa, thêm, xóa. Sửa nội dung quay về hai khung nhập với văn bản đã có.
- Tiếp tục hỗ trợ chế độ so sánh thư mục trong tab công cụ.

## Xuất nhiều file CSV

Cho phép xuất vào thư mục đã có. Nếu có file CSV trùng tên, hiện cảnh báo trước khi ghi. Chọn OK để thay thế các file trùng sau khi ghi xong nội dung mới. Chọn Hủy để dừng lượt xuất. Các file khác trong thư mục được giữ nguyên.

## Sửa dữ liệu và tra định nghĩa SQL

- Trong bảng dữ liệu, chọn ô rồi gõ để sửa. Tùy chọn tự lưu ghi thay đổi của dòng hiện có khi rời ô. Dòng mới vẫn được lưu thủ công.
- Cập nhật dòng yêu cầu đủ cột khóa chính hoặc khóa duy nhất phù hợp trong kết quả.
- Ctrl + chuột trái trong SQL hoặc XML đưa con trỏ tới khai báo trong file, hoặc mở định nghĩa tìm được ở tab riêng.
- Ctrl+Alt+D chuyển App hoặc Sys đồng thời ở khung DB và công cụ đang dùng.

## Bộ chọn đơn vị và nút cửa sổ

- Danh sách đơn vị chỉ hiện các mục đọc từ `entity` và chọn sẵn mục đầu tiên khi tải xong.
- Sáu nút ở góc trên phải có vùng bấm tối thiểu 48 × 48 px trong cửa sổ Windows. Giao diện hẹp hơn 480 px thu gọn các nút để vừa chiều ngang.
- Nút phóng to hiển thị một ô vuông ở kích thước thường và hai ô chồng nhau khi cửa sổ đã phóng to. Biểu tượng cập nhật theo trạng thái Windows, kể cả khi người dùng đổi kích thước qua Windows.

## Quay lại LSCode sau khi chạy nền

- Khi chuyển sang ứng dụng khác hoặc thu nhỏ cửa sổ, tạm dừng hiệu ứng Giáng sinh và kiểm tra thay đổi file nguồn. Khi quay lại, tiếp tục kiểm tra và cho thao tác trên cửa sổ. Bản nháp vẫn được lưu định kỳ trong lúc chạy nền.
- Nếu WebView2 dừng hoặc báo renderer mất phản hồi, ghi loại lỗi và trạng thái cửa sổ. Khi renderer đã dừng, cửa sổ Windows cho phép đóng trực tiếp. Nếu renderer đang treo, thao tác đóng từ Windows cho phép xác nhận đóng sau khi kiểm tra phản hồi. Lần mở sau đọc lại bản nháp đã lưu tự động.

## Thiết kế lại Cài đặt WebView

Phạm vi đã chốt ngày 16/12/2026. Giữ hộp Cài đặt, tổ chức lại nội dung theo sáu mục với điều hướng dọc bên trái. Bố cục dùng hệ giao diện của LSCode, lấy cảm hứng từ ảnh tham chiếu. [Đối chiếu hiện trạng và thiết kế](contexte/thiet-ke-cai-dat-webview.md)

| Mã | Tiêu chí nghiệm thu dự kiến |
| --- | --- |
| SET-01 | Mở được Cài đặt từ điểm vào hiện tại và mở thẳng Phím tắt từ bảng lệnh. Điều hướng qua các mục và trở về vùng làm việc bằng bàn phím, đưa focus về vị trí phù hợp. Workbench và tab tài liệu giữ trạng thái khi vào, ra Cài đặt. |
| SET-02 | Giữ một bản nháp xuyên suốt các mục. Xem trước theme trong Cài đặt và chỉ đổi IDE sau khi **Lưu thay đổi** thành công. Hủy, Esc và đóng hộp thoại hỏi trước khi bỏ bản nháp nếu có thay đổi. Lỗi lưu giữ bản nháp để thử lại. Kiểm tra trùng phím tắt và tương phản màu nút trên toàn bản nháp. |
| SET-03 | Kiểm tra bốn theme, cửa sổ rộng và hẹp, Windows scale 100% và 150%. Không cuộn ngang ngoài các danh sách có chủ đích. Trạng thái chọn, lỗi và focus đọc được bằng bàn phím và trình đọc màn hình. Thanh thao tác không che phần tử đang nhận focus. |
| SET-04 | Các cài đặt editor, lối tắt, SQL và công cụ vẫn có thể thao tác như hiện tại. Cập nhật vẫn kiểm tra phát hành khi người dùng bấm nút, có hủy và xử lý tài liệu chưa lưu theo hợp đồng hiện có. |
| SET-05 | Đo thời gian mở Cài đặt và phản hồi khi đổi mục trên cùng máy và cùng bản fixture. Preview tĩnh, tận dụng token và tải lười của LSCode. |

## Độ phản hồi khi chạy hai phiên WebView

- Hai tiến trình chạy cùng bản LSCode giữ giao diện và thao tác đóng phản hồi khi mở hai dự án, kể cả khi fixture mô phỏng đọc source chậm. Lượt kiểm tra thay đổi file giữ khả năng phát hiện chỉnh sửa từ bên ngoài.
- Bản nháp thuộc đúng phiên. Hai phiên có thể lưu phục hồi và thoát độc lập. Kiểm tra cả trường hợp phiên thứ hai không có bản nháp và trường hợp phục hồi từ phiên đã thoát bất thường.
- Hai tiến trình mở hoặc cập nhật các dự án khác nhau có thể giữ cả hai thay đổi của danh mục và lịch sử truy cập. Dự án vẫn mở được khi tệp thiết lập cục bộ bị hỏng và tệp lỗi được giữ để phục hồi.
- Đo một phiên và hai phiên với cùng kịch bản, ghi độ trễ luồng UI và CPU/GPU theo tiến trình. Đối chiếu WebView2 của LSCode, trình duyệt đang chạy và DWM tại thời điểm giật. Dùng fixture trong kiểm thử hồi quy.

## Cập nhật LSCode từ GitHub Releases

Mỗi lần push lên `main`, GitHub Actions build và kiểm thử LSCode Windows x64. Sau khi các kiểm tra đạt, workflow công bố bản chạy trực tiếp và bộ cài Inno Setup lên GitHub Releases của `longle993/LTHO-LSCode`. Từ bản đầu có updater, người dùng kiểm tra và cài bản mới trong **Cài đặt → Cập nhật**.

| Mã | Tiêu chí nghiệm thu |
| --- | --- |
| UPD-01 | Workflow chạy khi push `main`, tái sử dụng build WebView và hai bộ kiểm thử .NET của repo. Cả hai gói được tạo từ cùng bản Windows x64 self-contained và dùng chung phiên bản tăng dần, gắn với commit đã build. Phiên bản hiển thị trong ứng dụng, bộ cài và tag phát hành khớp nhau. |
| UPD-02 | Chỉ công bố release sau khi build, test và đóng gói thành công. Release có đủ gói chạy trực tiếp và bộ cài cùng metadata SHA-256. Lỗi hoặc lần chạy bị hủy giữ nguyên bản phát hành gần nhất. Lần chạy cũ hoặc chạy lại cùng phiên bản không được đưa kênh cập nhật lùi về sau. Gói phát hành chỉ chứa mẫu `appsettings.json` trống. |
| UPD-03 | Bấm **Cập nhật** mới kiểm tra. Giao diện hiển thị phiên bản đang dùng, kết quả đang kiểm tra, đã mới nhất, có bản mới, hoặc lỗi có thể thử lại. Chỉ phiên bản hợp lệ mới hơn mới có nút **Cài đặt và khởi động lại**. Chọn đúng gói cho bản cài hoặc bản chạy trực tiếp. Người dùng xác nhận trước khi thay file và có thể hủy ở các bước chưa áp dụng cập nhật. |
| UPD-04 | Kênh mở từ URL HTTPS cố định của GitHub Releases cho đúng repo. Dùng tên gói được quy định và đối chiếu SHA-256 từ metadata GitHub với dữ liệu tải trước khi chạy bộ cài hoặc giải nén. Sai hash, thiếu digest, sai gói, chuyển hướng ngoài máy chủ tải của GitHub, hoặc file ZIP có đường dẫn thoát thư mục hay tên đích trùng đều dừng trước khi sửa bản đang dùng. |
| UPD-05 | Cập nhật dùng luồng đóng ứng dụng hiện có để xử lý thay đổi chưa lưu. Nếu người dùng hủy đóng hoặc một tiến trình khác giữ file, updater không thay file trong lúc LSCode còn chạy. Bộ cài nâng cấp đúng thư mục hiện tại. Bản chạy trực tiếp giữ nguyên đường dẫn EXE và chỉ thay các file thuộc gói ứng dụng. Cả hai giữ nguyên `appsettings.json`, hồ sơ, dữ liệu người dùng và các file ngoài phạm vi gói. |
| UPD-06 | Bản chạy trực tiếp phải xác minh và chuẩn bị cả gói trước khi đóng LSCode. Lưu bản sao các file ứng dụng sẽ thay và thông tin khôi phục trước khi ghi. Thất bại khi thay file hoặc khi bản mới không khởi động đến trạng thái sẵn sàng sẽ phục hồi bản cũ tại đúng đường dẫn. Sau gián đoạn, lần chạy lại bộ cập nhật nhận ra cập nhật dở dang và phục hồi trước khi thử tiếp. Cập nhật lặp đồng thời cùng thư mục chỉ áp dụng một lần. |
| UPD-07 | Kiểm thử khóa hợp đồng phiên bản, kết quả của nút, chọn gói, xác minh tải xuống, bảo toàn dữ liệu và phục hồi tại chỗ. Kiểm chứng luồng tải và cập nhật từ gói thử nghiệm ở thư mục tạm, xác nhận EXE mới ở đúng đường dẫn và dữ liệu cũ còn nguyên. Tài liệu nêu cách cài thủ công bản đầu có updater. Vòng triển khai này bàn giao bản staging để duyệt, trước khi push `main` và phát hành công khai. |

Phạm vi bản đầu là Windows x64, một kênh cập nhật từ `main`, với xác nhận của người dùng trước khi cài đặt. Gói tải không chứa token GitHub hay cấu hình kết nối của máy build.

Bản chạy trực tiếp có thể tiếp nhận DLL chẩn đoán .NET x64 có tên theo phiên bản còn sót trong thư mục cũ nếu SHA-256 của tệp trùng với tệp cùng tên trong gói cập nhật đã xác minh. Tệp không khớp hoặc tệp ngoài mẫu tên này vẫn chặn cập nhật trước khi thay đổi bản cài.

## Cấu hình kết nối đồng bộ dự án

- WebView đọc kết nối danh mục dự án từ `appsettings.json` cạnh EXE. Ưu tiên `ConnectionStrings.ConnectStrEncrypted` theo định dạng FCode `ConnectStr`, rồi dùng `ConnectionStrings.ConnectStr` nếu ô mã hóa để trống.
- Khi cấu hình thiếu hoặc sai định dạng, thông báo chỉ rõ tệp và khóa cần kiểm tra. Bản mẫu trong mã nguồn để trống cả hai khóa.

## Trình duyệt mở chương trình

Mục **Mở trên** lưu theo dự án và người dùng Windows. Mở trực tiếp và mở với user mặc định cùng dùng lựa chọn này. Có thể giữ mật khẩu đã lưu khi đổi trình duyệt cho cùng tài khoản.

## Hiện sớm cây file của chức năng ERP — 14/12/2026

- Khi chọn chức năng, hiển thị Main và các file controller trực tiếp ngay khi tìm thấy. Người dùng có thể mở các file này trong lúc LSCode dò quan hệ và bổ sung phần còn lại vào **Source chính**.
- Danh sách hoàn tất vẫn gồm các file liên quan qua entity, họ Filter/Grid/Lookup và mẫu đã khai báo. **Tìm thêm** tiếp tục dò các tài nguyên mở rộng. Đổi chức năng hoặc dự án hủy lượt dò cũ.
- Đo riêng thời gian đến nhóm file đầu tiên và đến khi hoàn tất **Source chính**. Đối chiếu tập đường dẫn với bản trước trên cùng menu nguồn mạng.
- Lượt mở đầu dò đồng thời các chuỗi entity độc lập trong giới hạn số luồng đọc. Các chuỗi trong cùng lượt dùng lại kết quả kiểm tra và đọc đường dẫn trùng.
- Với source nhiều file, hiển thị kết quả đã xác định được trong khoảng hai giây đầu nếu nguồn đáp ứng, rồi thêm dần khi tìm được file. Hiện số file đã tìm ở đầu cây trong lúc đang dò. File đã hiện có thể mở ngay và vẫn giữ được khi nhận đợt tiếp theo.

## Tiện ích FAST theo luồng AutoLoginFBO v4 — 14/12/2026

- Quản lý danh sách hệ thống FAST trong popup LSCode. Tìm theo tên, Web Host hoặc tài khoản. Cho thêm, sửa, ghim, nhân bản, xóa và mở lại từ lịch sử. Web Host 2 là đích chính, Web Host 1 là đích tùy chọn.
- Từ icon, tab FAST dùng lại tài khoản của chính hệ thống trong phiên trình duyệt hoặc hiện form nhập tài khoản. Quản lý hệ thống mở từ mục Cài đặt của tiện ích. Xóa cookie chỉ áp dụng cho cookie của host khớp với URL FAST trong kho cookie của tab.
- Chế độ chỉ điền giữ bước Nhận cho người dùng. Chế độ tự đăng nhập đợi Đơn vị sẵn sàng, chọn mã hoặc tên đã cấu hình, mặc định chọn đơn vị hợp lệ có sẵn. Vé desktop chỉ cấp thông tin cho đúng Web Host của dự án và tab yêu cầu.
- Hồ sơ hệ thống lưu lâu dài. Mật khẩu nhập từ popup giữ trong phiên trình duyệt. Tài khoản mặc định của desktop tiếp tục dùng kho mã hóa theo user Windows.
- Trên Fast Accounting có ô Công ty, tiện ích đợi form tải Công ty. Nếu tên đăng nhập đã được điền sẵn còn Đơn vị trống, nhập lại tên qua luồng focus/blur của FAST trước khi tự bấm Nhận.
- Nhấp trái icon trên tab FAST có tài khoản trong phiên sẽ xóa cookie và tự đăng nhập ngay trên tab đó. Chỉ mở form khi thiếu tài khoản. Chuột phải chọn Cài đặt để quản lý hệ thống. Trang `Default.aspx` của hệ thống đã biết cũng hỗ trợ thao tác đăng nhập lại.
- Nếu FAST báo tài khoản đang có phiên đăng nhập, luồng tự đăng nhập chỉ xác nhận **Có** trong hộp thoại đóng phiên cũ của chính form đang chạy.

## Nạp theo thao tác khi khởi động — 12/12/2026

- Màn chọn dự án chỉ dùng thông tin hồ sơ. Khi vào dự án chưa mở file hoặc công cụ, LSCode chưa nạp Monaco, snippet, kết nối SQL, menu ERP hay danh sách DB Object.
- Monaco nạp ở tab file đầu tiên. Các công cụ tách gói nạp khi mở. Tab DB nạp trang đầu trực tiếp từ App. Tab Chức năng nạp Web hoặc Mobile theo lựa chọn, giữ kết quả của mỗi loại trong phiên và cho tải lại thủ công. Các thao tác dùng chung kết nối App/Sys của dự án.
- Nghiệm thu trên bản production bằng fixture qua bridge. Kiểm tra tài nguyên tải ở màn chọn dự án, các yêu cầu ở workspace trống và lần mở đầu tiên của DB, Web, Mobile và Monaco.

## Source chính theo FCode và sao chép file — đặc tả đã chốt 10/12/2026

- Khi nhấp đúp chức năng ERP, cây **File** ghim file chính lên đầu nếu xác định được. Nhóm **Source chính** dùng quy tắc tìm mặc định của FCode đã đối chiếu, gồm controller và mẫu in hoặc mẫu nhập được tham chiếu. File xuất hiện có thể mở ngay. Các quy tắc còn chưa xác minh được bằng mã FCode cần đối chiếu bằng danh sách file thực tế từ bộ menu mẫu.
- **Tìm thêm** ở cuối cây chạy bộ dò mở rộng hiện tại của LSCode. Phần bổ sung chỉ hiển thị các đường dẫn chưa có trong nhóm chính. Đổi chức năng hoặc dự án hủy lượt dò cũ và giữ các tab đã mở.
- **Chọn** cạnh **Tìm thêm** bật chế độ checkbox cho file và thư mục của controller đang mở. Chọn một thư mục áp dụng cho các file đã tải bên dưới thư mục đó. Checkbox thư mục có trạng thái chọn một phần. Kết quả tải thêm giữ các mục đã chọn và không tự đánh dấu file mới. Lệnh **Sao chép N file…** chỉ lấy các file đã đánh dấu trong hai nhóm của controller đó.
- Hộp thoại **Sao chép file** chọn dự án đích theo mã dự án, gợi ý đường dẫn từ hồ sơ, có tùy chọn **Đường dẫn Mobile** và nút **Duyệt…** để chọn thư mục khác. **Đường dẫn Mobile** chỉ đổi đích. Hồ sơ thiếu đường dẫn Mobile cho phép chọn đích thủ công. Bảng xem trước hiển thị thư mục tương đối, tên nguồn, phần mở rộng và đường dẫn đích. Có thể sửa tên file đích trên từng dòng trong cùng thư mục tương đối.
- Mặc định bỏ qua file đích đã tồn tại và hiển thị xung đột trước khi sao chép. Ghi đè chỉ áp dụng cho các file người dùng đã chọn xác nhận. Kiểm tra lại vị trí nguồn và đích trước khi ghi. Báo trạng thái sao chép, bỏ qua hoặc lỗi cho từng file.

## Mở source ERP theo hai đợt

- Cây File đặt file source chính trên cùng, rồi đến các nhánh có file trực tiếp trong **Dir → Filter → Grid → Lookup → Report**. File đã hiện mở được ngay. Nút **Tìm thêm** nằm cuối cây. Khi bấm nút, LSCode dò controller con, include và mẫu in rồi bổ sung trong mục **Source tìm thêm** phía dưới các nhánh chính.
- Tìm mẫu in theo khai báo XML của báo cáo và thư mục `Templates` cùng cây controller. Hỗ trợ Excel (`.xlsx`), Crystal (`.rpt`) và FastReport (`.frx`) có khai báo xác định được. Loại trùng theo đường dẫn. Mở mẫu bằng liên kết ứng dụng của Windows hoặc hiển thị vị trí trong Explorer nếu thiếu liên kết.
- Dùng chỉ mục đường dẫn theo dự án trong một phiên, dùng lại nội dung include trong một lượt dò và dựng lại chỉ mục bằng **Tải lại**. Khi đổi chức năng hoặc dự án, hủy các phần việc nền của lượt cũ và giữ tab đang mở.
- Generate Update có nút **Tìm thêm** cho chức năng được liên kết và chỉ tạo gói sau khi dò xong. Native xác minh các tệp đã chọn trên nguồn trước khi tạo gói. Đo riêng thời gian thấy nhóm File đầu tiên, editor sẵn sàng, lượt tìm thêm hoàn tất và menu Chức năng Web/Mobile.

## Bố cục không gian làm việc và theme Giáng sinh

- Thanh tìm kiếm trên cùng là điểm mở bảng lệnh. Giữ phím tắt `Ctrl+Shift+P` và tên truy cập cho nút tìm kiếm khi giao diện thu hẹp. Thanh dự án ưu tiên tên dự án và thao tác mở thư mục. Đường dẫn dài rút gọn trong phần còn lại và vẫn mở hoặc sao chép được.
- **Thao tác dự án** chứa **Làm mới web.config** và **Xóa Structure/App**. Có thể mở bằng bàn phím, thoát bằng Esc hoặc khi rời menu. Giữ trạng thái vô hiệu khi chưa chọn dự án hoặc đang xử lý, cùng bước xác nhận trước khi xóa.
- Trong **Cài đặt → Giao diện**, chọn theme, màu nhấn và hiệu ứng hạt trên màn chính. Gói bảng màu chi tiết vào mục **Màu nút tùy chỉnh**, mặc định thu gọn. Cảnh báo tương phản vẫn đọc được khi thu gọn và lưu tiếp tục kiểm tra tương phản.
- **Giáng sinh** là theme tùy chọn của WebView, dùng nền xanh băng. Màn chào tách cây thông, chữ **Merry Christmas** và nhóm nhân vật từ ảnh gốc thành các lớp trên nền. Bông tuyết rơi và xoay, dây đèn neon sáng dịu theo nhịp. Logo ở màn chào dự án, khởi động có thông tin theme và thanh tiêu đề có mũ Noel. Tắt **Hiệu ứng hạt** hoặc bật giảm chuyển động để bông tuyết, đèn và xe tuần lộc giữ trạng thái tĩnh.
- Có thể chọn theme Giáng sinh trong Cài đặt hoặc qua nút đổi theme. Lưu lựa chọn và bảng màu nút theo theme qua lần mở lại. Monaco dùng bảng cú pháp sáng trên nền xanh rất nhạt. Đổi sang theme khác sẽ gỡ trang trí theo mùa.
- Thanh trạng thái có các căn nhà và xe tuần lộc tách từ ảnh làng tuyết do người dùng cung cấp. Xe chạy ngang giữa thông tin kết nối và vị trí dòng/cột. Hai thông tin vẫn đọc được ở cửa sổ hẹp. Tắt **Hiệu ứng hạt** hoặc bật giảm chuyển động giữ xe ở trạng thái tĩnh.

## Hiệu ứng nền màn chào và khởi động

- Khi vùng soạn thảo trống, các hạt nền biến dạng theo đường rê chuột rồi trở về trạng thái tĩnh. Mở tài liệu hoặc công cụ sẽ dừng hiệu ứng. Tùy chọn giảm chuyển động giữ hạt đứng yên và theme tương phản cao ẩn lớp hạt.
- Màn khởi động Windows hiển thị cùng hiệu ứng trong lúc WebView2 chuẩn bị, và màn tải WebView tiếp tục hiển thị khi cần. Luồng nội suy theo từng khung hình và mờ dần khi dừng chuột. Hệ thống giảm chuyển động hoặc tương phản cao áp dụng cho màn khởi động Windows.
- Ô **Hiệu ứng hạt** trong **Cài đặt → Giao diện** mặc định bật. Lưu thay đổi áp dụng ngay cho màn chào và áp dụng cho màn khởi động ở lần mở sau.

## Generate Update và công cụ xem source ERP

- Generate Update có ba cột Yêu cầu, Nội dung và Source ERP. File Path cho nhập nhiều dòng, SQL Object và SQL Data gọn hơn. Sửa tiêu đề tại chỗ, rời ô hoặc Ctrl+S lưu cả yêu cầu. Đường dẫn gói có nút sao chép và mở thư mục bằng biểu tượng. Gói update bắt đầu bằng tên máy và phản hồi thao tác dùng thông báo LSCode.
- Editor XML dùng cùng nút thông tin để mở và đóng bảng Thông tin source. Ctrl+G hiển thị Tag/Detail dựa trên cấu trúc FcodeViewer.
- Làm mới web.config ưu tiên file cấu hình ứng dụng chứa source đang mở, trong phạm vi dự án. Việc ghi lại kích hoạt cơ chế làm mới của ứng dụng web.
- Preview Grid/Dir hiển thị ngăn cách ngang Break, toolbar theo mẫu Green và nhóm categoryIndex -1 sau các nhóm còn lại.
- Preview Dir hiển thị footer `Break` thành đường kẻ và footer `LabelDescription` thành nhãn căn theo cột số tiền. Nhóm tổng cuối form có đường phân cách riêng.
- Toolbar preview Grid/Dir đổi các khóa `Toolbar.New`, `Toolbar.Edit`, `Toolbar.Delete`, `Toolbar.Search`, `Toolbar.View`, `Toolbar.Copy` thành Mới, Sửa, Xoá, Tìm, xem, Chép dữ liệu. Nút XML có `command="Separate"` hiển thị dấu `|`.

## Tải cây chức năng và mở bảng SQL

- Cây Chức năng Web hiển thị ngay khi dữ liệu Web sẵn sàng. Giữ phân quyền, Startup và cách chọn nguồn của menu Web/Mobile.
- Khi mở dự án có App DB dạng `%Database`, App và SYS cùng máy chủ SQL và cấu hình kết nối tương thích, dùng lại kết nối SYS để tránh mở hai kết nối vật lý nối tiếp. Giữ thứ tự chọn `_A` rồi `_App` và đường tra cứu riêng khi cần.
- DB Object tải sẵn trang đầu từ App sau khi luồng tải menu SYS hoàn tất. Giữ tìm chuỗi theo tên và định nghĩa, phân trang, quyền xem định nghĩa, tìm tự động khi gõ và tìm ngay bằng Enter.
- Sau khi LSCode thay đổi cấu trúc database thành công, lần gọi IntelliSense tiếp theo thấy schema mới trên đúng kết nối.
- Khi mở **Cấu trúc và dữ liệu** với tên bảng xác định, giữ yêu cầu trong lúc kết nối. Tự đọc bảng khi kết nối sẵn sàng, kể cả khi danh mục bảng chưa tải xong. Hiển thị lỗi đọc thật và không áp kết quả cũ lên tab đã đóng hoặc đổi kết nối.
- Xác định các lượt chờ trong mã và kiểm chứng trên fixture. Ghi riêng thời gian đo được và phạm vi cần đo trên LAN.

**Thông báo thực thi SQL.** Tab **Thông báo** hiển thị xác nhận hoàn tất màu xanh lá, nội dung SQL Server trả về màu đen ở giao diện sáng và lỗi thực thi màu đỏ. Giao diện tối và tương phản cao dùng màu chữ theo chủ đề để dễ đọc. Khi chuyển tab SQL, thông báo và màu đi theo kết quả của tab đó.

Khi lưu một menu mới, LSCode tạo cả dòng `dbo.wcommand` và dòng `dbo.command` tương ứng trong cùng transaction. Dữ liệu dùng schema thật của từng bảng, bỏ cột identity/computed/rowversion, kiểm tra cả hai dòng khác NULL và hoàn tác toàn bộ nếu ghi lỗi hoặc còn NULL.

Trong **Cấu trúc và dữ liệu**, nhấn tiêu đề cột sắp xếp theo cột đó; nhấn lần nữa đổi ASC/DESC và tải lại từ trang đầu. Generate Update không liệt kê toàn bộ stored procedure của target nữa; cây Source ERP chỉ hiện các store được source của menu/báo cáo đang chọn gọi qua `exec`/`execute`, kể cả lời gọi nằm trong entity ngoài file, để thêm nhanh vào SQL Object. Mỗi gói sinh thêm `Update-info.txt` ghi tên máy tạo, thời điểm và tiêu đề yêu cầu.

Khi mở file `.f`/`.xml` trong `Controllers/Dir`, `Controllers/Filter` hoặc `Controllers/Grid`, editor có bảng **Thông tin source** ngay dưới thanh công cụ. Loại chức năng lấy từ cột `type` của `dbo.wcommand`: `D` là **Danh mục**, `V` là **Chứng từ**, để trống là **Báo cáo**; không suy đoán loại từ tên file hoặc thẻ XML. Bảng hiện table, key/code và order lấy từ khai báo `dir/grid`. Store trong phần Processing và entity liên quan chỉ hiện với **Báo cáo**; danh mục và chứng từ không hiện store. Nhấn giá trị để sao chép. Bảng có thể thu nhỏ thành biểu tượng thông tin trên thanh editor và biểu tượng đó mở lại bảng mà không che vùng soạn thảo.

Khi mở source của một menu ERP, cây source đọc cả các entity nội tuyến và entity/DOCTYPE ngoài file được dùng trong `showForm`. File khai báo entity, controller của form được gọi và các form gọi tiếp được đưa vào cùng cây nếu nằm trong project; vòng tham chiếu không làm treo quá trình quét.

Khi tab SQL Profiler đang được chọn, nút tải lại trên đầu sidebar đổi thành **Reset SQL Profiler**. Thao tác này bỏ phiên trace hiện tại kể cả khi reader đã lỗi hoặc server không còn trace, xóa dữ liệu/lỗi cũ và tự bắt một phiên mới bằng target, tài khoản, bộ lọc và đường dẫn Profiler hiện tại. Trong lúc reset không được tạo hai phiên song song.

Khi đóng ứng dụng, phiên Profiler được dọn theo chế độ best-effort trong lúc dispose DI container. Nếu SQL Server đã tự xóa trace hoặc kết nối hết hạn sau khi máy khóa lâu, lỗi cleanup không được hiện thành hộp thoại và không được chặn đóng ứng dụng. Nút **Dừng** Profiler khi ứng dụng còn hoạt động vẫn báo lỗi cleanup để người dùng biết trạng thái thật.

Khi nhấp đúp table, view, stored procedure hoặc function trong tab DB, source sinh ra bắt đầu bằng kiểm tra `sysobjects` và `OBJECTPROPERTY(id, 'IsEncrypted') = 0`, tiếp theo là lệnh `DROP` đúng loại object và `GO`. Hai dòng `--SET QUOTED_IDENTIFIER OFF`/`--GO` được giữ dạng comment trước định nghĩa `CREATE`; tên schema/object được quote và script chỉ có một `GO` kết thúc mỗi batch.

Thanh file nhóm các tab đang mở theo controller ERP. Nhóm thu gọn chỉ hiện một tab có nền riêng, tên controller và số file; bấm tab nhóm sẽ mở ngang các file, bấm lại hoặc bấm nhóm khác sẽ thu nhóm hiện tại. Mở file từ cây controller tự mở đúng nhóm và cuộn thanh tab tới file vừa chọn. Nút **Bỏ nhóm** hoặc menu chuột phải trên tab file trả các file về tab thông thường mà không đóng hoặc thay đổi nội dung; tab đã bỏ nhóm có menu chuột phải để nhóm lại theo controller.

Trong layout `<view>` của file XML/F, khi chọn một tham chiếu field ở bên phải dấu `:`, editor hiển thị popup nhỏ với tổng chiều rộng và toàn bộ dãy cột lấy từ dòng `<item value="…"/>` khai báo độ rộng gần nhất; đoạn cột thuộc field được đặt trong ngoặc vuông, ví dụ `[100], 30, 50, 0, 100`. Đồng thời, đúng đoạn mask `1/0` ở bên trái tương ứng với field được tô đỏ; rời khỏi field hoặc sửa nội dung sẽ xóa popup và đánh dấu. Tooltip hover chỉ bị tắt tại đúng field đang có popup click; rê sang field khác vẫn hiện tooltip. Click field mới sẽ chuyển trạng thái loại trừ sang field đó.

LSCode tích hợp **Codex · Trợ lý AI** bằng phiên đăng nhập ChatGPT của Codex CLI trên máy người dùng, không yêu cầu hoặc lưu API key trong ứng dụng. Biểu tượng Codex mở cửa sổ hội thoại; nếu chưa đăng nhập, người dùng có thể mở luồng **Đăng nhập bằng ChatGPT**. Mỗi câu hỏi nhận ngữ cảnh workspace, file đang mở và tối đa 24.000 ký tự nội dung editor. Bản đầu chạy Codex trong sandbox chỉ đọc: được phân tích source nhưng không tự sửa file hoặc chạy thao tác làm thay đổi dữ liệu. Cùng cuộc trò chuyện giữ thread để hỏi tiếp; người dùng có thể dừng yêu cầu hoặc tạo cuộc trò chuyện mới.

Menu chuột phải trong cây nguồn ERP có mục **Xóa file**. Hộp xác nhận hiện đường dẫn và cảnh báo xóa vĩnh viễn. File đang mở cần được đóng trước khi xóa. Cây nguồn bỏ file sau khi thao tác thành công.

Khi mở source của một menu ERP, cây File và danh sách tài nguyên F3 lần theo Grid con và các lời gọi form trong Main hoặc controller. Tên form có thể là chuỗi cố định hoặc được truyền qua entity nội tuyến/entity ngoài file. Mỗi form liên quan hiện các file .f/.xml tìm được, kể cả form gọi tiếp form khác.

Danh sách phiên bản trong **Source Collection** xổ ra theo dạng cây. Phân hệ/sản phẩm lấy từ folder mẹ là nút cha in đậm, có nền và có mũi tên đóng/mở; các folder con là phiên bản được thụt vào. Nhóm chứa phiên bản đang chọn tự mở, các nhóm khác mặc định thu gọn. Trong từng nhóm, phiên bản mới được xếp trước phiên bản cũ; ô tìm phiên bản tìm được cả mã nhóm. Vùng xổ xuống rộng tối thiểu 420 px khi màn hình cho phép. Folder hướng dẫn có tên bắt đầu bằng `ZZZ` không được nạp vào catalog hoặc cây phiên bản.

Mỗi lần bấm nền editor ngoài các pop-up entity F12 hoặc nhấn Esc chỉ đóng pop-up mở gần nhất. Khóa cuộn giới hạn ở nền editor cho đến khi đóng pop-up cuối. Các chức năng ngoài editor vẫn hoạt động.

Xuất CSV từ kết quả SQL dùng UTF-8 có BOM để Excel nhận đúng dấu tiếng Việt khi mở trực tiếp.

Bảng lệnh có biểu tượng bánh răng **Chỉnh sửa phím tắt** cạnh nút đóng, mở trực tiếp trang Phím tắt. Phím tắt cá nhân được lưu theo tài khoản Windows trong file mã hóa riêng ngoài thư mục cài đặt. Bản cập nhật dùng lại các thiết lập đã lưu khi giữ cùng thư mục dữ liệu người dùng.

Sau khi F5, truy vấn trả bảng tự mở **Kết quả**, kể cả bảng rỗng. SQL Server trả số dòng ảnh hưởng âm thì bỏ qua số đếm. Lệnh thay đổi dữ liệu thành công hiển thị **Thực hiện lệnh thành công, đã thay đổi N dòng.**; lệnh thành công không trả bảng, số dòng hay thông báo hiển thị **Các lệnh đã được thực hiện thành công.**

Mở **SQL Profiler** sẽ tự lấy server và database từ tab hiện tại hoặc dự án, điền bộ lọc và bắt đầu thu sự kiện. Dùng đường dẫn `PROFILER.EXE` đã chọn hoặc bản SSMS mặc định khi có. Khi thiếu SSMS, dùng SQL Trace tích hợp cho SQL Server 2008, máy chủ SQL2014 có tài khoản Profiler riêng hoặc khi người dùng nhập tài khoản thu riêng; SQL Server 2012 trở lên có thể dùng Extended Events. WebView mặc định dùng tài khoản thu riêng cho Profiler và cho phép nhập tài khoản khác để chạy thủ công. Batch tạo/dọn trace không chứa cú pháp `THROW` để tương thích SQL Server 2008. Người dùng vẫn có thể chọn `PROFILER.EXE` trong Cài đặt hoặc ngay trong tab Profiler.

Sau khi Dừng rồi Chạy lại, SQL Profiler tiếp tục nối sự kiện mới vào lưới hiện có. Dữ liệu đã thu chỉ được xóa khi người dùng bấm **Xóa**.

Trong lưới SQL Profiler, cột **ID** hiển thị tên ứng dụng đã tạo kết nối (`ApplicationName`/`client_app_name`), ví dụ `1` hoặc `.Net SqlClient Data Provider`. Nhấp một lần vào ô cột **SQL** chỉ chọn/xem; nhấp đúp mới sao chép toàn bộ nội dung gốc và hiện thông báo **Đã sao chép SQL.**, kể cả khi ô chỉ hiển thị một phần. Sự kiện lỗi SQL có severity từ 11 phải được ghép với câu lệnh đang chạy: câu SQL gây lỗi được tô nền đỏ, còn dòng thông báo ngay sau nó hiển thị chữ đỏ. Cảnh báo severity dưới 11, gồm `Warning: Null value is eliminated...`, vẫn hiển thị nhưng không tô đỏ cảnh báo hoặc câu SQL. Bộ thu phải lấy cả sự kiện bắt đầu câu lệnh, severity và thông báo lỗi để vẫn hiển thị được câu SQL không phát sinh sự kiện hoàn tất.

Ô **SQL đang chọn** của Profiler hỗ trợ Ctrl+A, Ctrl+C và nút **Sao chép SQL** với toàn bộ nội dung gốc. SQL dài qua nhiều khối dữ liệu trace không được dừng ở ký tự NUL nội bộ hoặc mất các dòng phía sau.

Khi mở hoặc chuyển sang file `.xml`, panel Kết quả/Thông báo/Vấn đề tự thu gọn để dành chiều cao cho editor. Dữ liệu trong panel được giữ nguyên và người dùng có thể mở lại ngay từ thanh panel.

Trong **Dự án của bạn**, nút **Đồng bộ** đọc danh mục QLYC bằng `ns_getListDept`. Khi chưa có tên LSCode hoặc danh mục trả rỗng cho tên đã lưu, dùng `CurrUser` của FSD Studio nếu xác định được trong phiên Windows hiện tại. Đồng bộ thêm mã dự án mới, cập nhật profile đang sử dụng, giữ profile ngừng dùng và giải thích kết quả rỗng.

**Đề xuất giao diện.** Phân loại nút thành Primary, Secondary, Tertiary/Ghost, Destructive và Icon Button. Người dùng tùy chỉnh màu theo loại và theo theme, xem trước, lưu và đặt lại. Nghiệm thu bao gồm tương phản, thao tác bàn phím và tương thích với cấu hình màu nhấn cũ. Xem [đặc tả nút và theme](docs/specifications/BUTTON-THEME.vi.md).

Trong tab SQL, gõ `@` để gợi ý tham số của `CREATE/ALTER PROC` và biến khai báo trong tài liệu. Gõ `#` để gợi ý bảng tạm từ `CREATE TABLE` và `SELECT INTO`. Gợi ý lọc theo tiền tố và thay cả ký tự `@` hoặc `#` khi chèn.

Nâng cấp đã triển khai: [Generate Update và SQL không giới hạn timeout](docs/guides/ADVANCE-NOTE.vi.md#đặc-tả-nâng-cấp--17112026). Nghiệm thu: nhấp đúp ERP lấy source vào cây dưới danh sách yêu cầu, lọc `.f` cho Dir/Filter/Grid, tìm và thêm File Path; SQL Object nhận tên table/store/function để sinh DROP + CREATE; Ctrl+D tại Cấu trúc và dữ liệu lưu `bảng: WHERE` vào SQL Data để sinh INSERT; xuất gói Generate Update và giữ khả năng hủy SQL chủ động.

Cung cấp một IDE Windows cho người phát triển và bảo trì FAST ERP. Người dùng có thể chọn dự án, tìm menu và controller, sửa source, làm việc với cơ sở dữ liệu và dùng các công cụ hỗ trợ trong cùng workbench.

| Phạm vi | Tiêu chí nghiệm thu |
| --- | --- |
| Editor và workspace | Mở, tìm kiếm, định dạng, chia pane và lưu file. Kiểm tra thay đổi ngoài ứng dụng. Tệp XML luôn được lưu bằng UTF-8 có BOM. Khai báo encoding, nếu có, khớp với định dạng khi lưu. Các định dạng khác giữ encoding khi lưu. Kéo file từ Explorer vào cửa sổ sẽ mở file; Ctrl+Shift+P mở bảng lệnh và focus ô tìm. Snippet người dùng có khóa bắt đầu bằng `/` xuất hiện ngay trong gợi ý SQL; Enter/Tab thay khóa bằng nội dung và đặt caret theo vị trí đã lưu. Cửa sổ không chrome có viền bao theo theme để phân biệt khi chồng nhiều cửa sổ. Toolbar editor không hiện lối tắt Generate Update/SQL Watch; ô tìm và target được co giãn nhưng nút Chạy luôn đọc trên một dòng khi đổi kích thước cửa sổ. |
| Dự án, menu và source ERP | Chọn hoặc đồng bộ profile, import/export qua tệp, giữ đúng ngữ cảnh dự án khi mở menu, controller và Source Collection. Panel Chức năng tải Web từ `wcommand` trước, sau đó kiểm tra Mobile từ `dvcommand` ở nền. Cây Web hiển thị cả menu cấp mẹ độc lập chưa có menu con. Nhấp đúp tên menu tải cây source chính theo link hoặc `sysid` rồi chuyển sang tab File nhưng không mở hoặc trỏ vào file nào; bấm mã menu Web mở form sửa như F3. Khi quay lại tab Chức năng, trạng thái mở của cây và toàn dòng menu vừa chọn vẫn được giữ và tô đậm. Menu chuột phải có **Làm mới menu** để bỏ qua cache và tải các mục vừa thêm mà không mất nhánh đang mở hoặc lựa chọn còn hợp lệ. Lưu menu mới ghi đồng thời `wcommand` và `command`. F12 và các thao tác sửa/sinh script trong menu chuột phải chỉ áp dụng Web để sinh script INSERT `wcommand` và `command`. |
| SQL và danh mục | Target App/SYS gắn với từng tab. Truy vấn có thể hủy. Cấu trúc và dữ liệu có SELECT, WHERE chiếm 70% và ORDER BY chiếm 30% trên cùng hàng; màn hẹp tự xếp dọc. Nhấn tiêu đề cột sắp xếp ASC/DESC và tải lại trang đầu. Trạng thái/lỗi dùng toast nội bộ và xác nhận xóa dùng modal LSCode, không gọi hộp thoại hệ thống. Lưới dùng cùng ngôn ngữ với kết quả SQL: kéo chọn vùng, chọn dòng/cột/toàn bảng, Ctrl+C, sửa trực tiếp ô và F8 mở xác nhận xóa các dòng được chọn theo khóa chính. Enter xác nhận xóa theo tiêu điểm mặc định, Esc hủy; dropdown hiển thị App/Sys, Ctrl+Alt+D đổi target của tab bảng. Ctrl+D tại bảng lưu khóa dữ liệu vào Generate Update; menu Tập lệnh mở trên top-layer để không bị toolbar cắt. Nhấp chuột phải trên bề mặt dữ liệu mở cùng menu với nút Tập lệnh, gồm đóng băng đến cột đang trỏ, thêm key vào SQL Data, tạo bảng, INSERT kết quả hiện tại và xóa bảng; chuột phải trong ô đang nhập vẫn giữ menu soạn thảo của hệ thống. Đóng băng giữ cột số dòng và tất cả cột từ đầu đến cột đích khi cuộn ngang; chọn lại chức năng từ toolbar hoặc menu chuột phải sẽ bỏ đóng băng. Gợi ý SQL gồm schema, cột, biến, bảng tạm và snippet nhanh khai báo trong ứng dụng. Thanh Kết quả đếm thời gian mỗi 100 ms khi đang chạy và giữ tổng thời gian sau khi hoàn tất, lỗi hoặc dừng. |
| Công cụ tích hợp | Dùng Generate Update, Template Studio, Profiler và SQL Watch trên WebView. Ctrl+Shift+4 mở Generate Update. Cài đặt phím tắt là một tab riêng, có tìm kiếm và nhóm theo chức năng. Thao tác breakpoint/step được chuyển sang SSDT. |
| Phân phối | Build WebView và các project Template Studio từ checkout LSCode. Xác minh gói cài và smoke trên Windows x64. |

Xem [ma trận WebView](docs/specifications/WEBVIEW-MIGRATION.vi.md) và [đặc tả Table Designer](docs/specifications/CATALOG-TABLE-DESIGNER.vi.md) để tra tiêu chí chi tiết. [PLAN.md](PLAN.md) ghi phạm vi còn cần nghiệm thu theo các tài liệu hiện có.

Trong **Dynamic Template Studio**, tự lưu chờ 800 ms sau chỉnh sửa và ghi nền theo từng lượt. Các thay đổi thực hiện trong lúc ghi được lưu ở lượt tiếp theo. Nút bút chì cạnh tên bảng hoặc field mở ngay ô đổi tên tại chỗ. Ô From hiển thị ví dụ JSONPath theo chế độ Object hoặc Array khi chưa có giá trị.

Lưới Cấu trúc và dữ liệu hiện viền trên mỗi ô được quét và dùng nền xám cho ô nhập. Lưu hoặc Ctrl+S ghi cả lô dữ liệu, gồm thay đổi khóa cho phép ghi. Khi có xung đột khóa, toàn bộ lần lưu được hoàn tác và các ô khóa của dòng lỗi được đánh dấu sau khi khôi phục giá trị.

Sau khi tạo bảng trong LSCode, ô FROM tìm được bảng mới ngay khi quay lại tab Cấu trúc và dữ liệu trên cùng kết nối. Chọn bảng tải được cấu trúc và dữ liệu ngay lần đầu. Tập lệnh INSERT của bảng dùng `dd/MM/yyyy` cho `smalldatetime` và `dd/MM/yyyy HH:mm` cho `datetime`, với chuyển đổi ngày tường minh để chạy được trên phiên SQL Server dùng `mdy`. Lỗi SQL và lỗi tra cứu bảng hiện trong thông báo nổi có thể đóng mà không thay đổi vị trí vùng làm việc.

Khi F5 thực thi thành công một đoạn SQL không trả tập kết quả, LSCode tự mở tab **Thông báo**. Nội dung do SQL Server trả về được giữ nguyên; nếu không có nội dung, hiển thị câu tiếng Việt **Các lệnh đã được thực hiện thành công.**

Khi F5 gặp lỗi SQL, LSCode tự mở **Thông báo** trong panel dưới và giữ lỗi theo đúng tab SQL; vị trí lỗi vẫn được liệt kê trong **Vấn đề** để nhảy đến dòng tương ứng. Lỗi SQL không được hiện ở banner phía trên editor hoặc thông báo nổi toàn cục. Banner đỏ phía trên editor chỉ dành cho lỗi phân tích XML/DTD của file `.xml`/`.f`, đặc biệt entity chưa khai báo.

Trong **Cấu trúc và dữ liệu** của WebView, truy vấn có thể duyệt qua dòng thứ 1.000 bằng các nút chuyển trang. SQL chỉ đọc dữ liệu của từng trang có giới hạn dung lượng, còn lưới chỉ dựng các hàng gần vùng đang xem. Chuyển trang dùng SELECT, WHERE và ORDER BY của lần chạy hiện tại. Các thao tác chọn, sửa, xóa, sao chép và xuất INSERT áp dụng cho dữ liệu trên trang đang xem. Ô **Tìm kiếm** ở thanh bên trái tự tìm theo nội dung khi gõ, hiện mỗi tệp khớp một lần và mở đến vị trí khớp đầu tiên.

Khi lưu **Dynamic Template Studio**, lỗi kiểm tra dữ liệu chỉ rõ template, bảng, field và ô nhập nếu xác định được. Chọn lỗi sẽ mở đúng vị trí sửa. Thuộc tính template nằm dưới danh sách bảng ở cột trái. Chọn một dòng field sẽ mở thuộc tính field phía trên lưới.

Trong **Dynamic Template Studio**, khi thư mục được chọn bằng **Mở project Studio** chưa có `project.json`, Studio hỏi có tạo project ngay trong thư mục đó không. Hủy hộp thoại không tạo tệp. Khi xác nhận, Studio tạo manifest mới và đọc các template hợp lệ đang có trong `templates` và `templates/get`.

Người dùng có thể xóa template GET hoặc SET đang chọn, xóa field đang xem hoặc xóa nhiều field đã đánh dấu. Hộp thoại xác nhận nêu đối tượng sẽ xóa. Studio yêu cầu sửa quan hệ hoặc ánh xạ trước khi xóa field còn được tham chiếu. Có thể hoàn tác trong phiên. Sau khi lưu project và mở lại, template hoặc field đã xóa không xuất hiện trở lại.

Trong **Thiết kế**, thuộc tính bảng nằm dưới danh sách bảng ở cột trái. Vùng thuộc tính field luôn hiện ở đầu cột phải và để trống khi chưa chọn field. Ở bố cục hai cột, danh sách field cuộn bên dưới vùng thuộc tính.

**Nhập field từ JSON** nhận bản ghi, mảng bản ghi và đoạn thuộc tính chứa mảng như `"data": [{"Code":"A01"}]`, có hoặc không có ngoặc nhọn ngoài. Với nguồn `data`, xem trước hiện `$.data[*]` và chế độ Array. Khi áp dụng, Studio cập nhật From và thêm các field với JSONPath tương đối theo từng bản ghi. Các đường dẫn đã có mapping được bỏ qua. JSON sai được báo ngay dưới ô nhập.

**JSON Preview** cho sửa hoặc dán toàn bộ JSON template runtime. **Áp dụng JSON vào thiết kế** kiểm tra schema và mã trùng trong nhóm GET hoặc SET, hỏi trước khi thay thiết kế đã có, sau đó mở lại **Thiết kế**. Tên bảng, From, kiểu và độ dài SQL, Key, Required, Default và AllowedValues được đưa vào giao diện và có thể hoàn tác cùng một lượt.

## Xem trước Grid/Dir và chỉnh template GET/SET

- Preview Grid giữ thứ tự cột trong view, áp dụng độ rộng đã khai báo và ẩn cột `hidden="true"` hoặc `width="0"`. Preview Dir phản ánh loại ô, nhóm category, các khai báo độ rộng liên tiếp và vùng Grid chi tiết theo hai script tham chiếu. Dùng nội dung editor hiện thời, gồm sửa đổi chưa lưu.
- Studio cho lọc **Tất cả / GET / SET**. Cả hai loại đều chỉnh sửa, lưu và mở lại được. SET nằm ngay dưới `templates`, GET nằm dưới `templates/get`. Hai loại có thể dùng cùng mã. Dự án v1 hiện có vẫn mở được.
- Hiện mẫu có sẵn và giữ mẫu nhập trong phiên để suy luận hoặc thử mapping. Lưu, tự lưu, bản nháp và xuất project không ghi dữ liệu mẫu mới. Giữ nguyên tệp mẫu cũ.
- Kiểm tra bằng cấu hình giả lập, gồm Grid có cột ẩn, Dir nhiều nhóm độ rộng, hai template cùng mã khác loại và lưu lại khi có mẫu nhập trong phiên.

## Tốc độ cuộn chuột trong editor WebView

- Trong **Cài đặt → Trình soạn thảo → Tốc độ cuộn chuột**, chọn 0,5×, 1×, 1,5×, 2× hoặc 3×. **Lưu thay đổi** áp dụng ngay cho các editor đang mở và lưu cho lần khởi động sau. Chọn bỏ bản nháp khi đóng Cài đặt giữ tốc độ hiện tại.
- Hồ sơ thiếu thiết lập hoặc có hệ số ngoài danh sách dùng 1×. Hệ số áp dụng cho cuộn dọc và cuộn ngang bằng con lăn trong Monaco, gồm editor chính, editor chia đôi và cửa sổ xem nhanh entity. Cử chỉ Ctrl + con lăn vẫn dùng để đổi cỡ chữ. Phiên bản WPF/AvalonEdit đời trước nằm ngoài phạm vi.

## Ghost text trong editor XML và SQL

Khi đang gõ một tiền tố có gợi ý phù hợp, Monaco hiển thị phần còn thiếu ngay sau con trỏ bằng màu gợi ý của theme hiện hành. Ghost text dùng nguồn IntelliSense sẵn có trong LSCode. Nội dung chỉ được chèn khi nhấn Tab để nhận. Esc ẩn gợi ý.

Gợi ý tự động dùng dữ liệu cục bộ cho markup XML và cho SQL trong tab truy vấn, file SQL hoặc vùng SQL nhúng trong XML. Dùng Ctrl+Space để mở danh sách IntelliSense với snippet và metadata kết nối theo ngữ cảnh.

Từ khóa SQL theo kiểu chữ của tiền tố đang gõ. Ví dụ, `se` hoàn tất thành `select` và `SE` thành `SELECT`. Gợi ý inline dùng độ đậm chữ đồng nhất. Mở rộng lựa chọn theo ngữ cảnh, giữ cách viết của tên XML và định danh, đồng thời ưu tiên xử lý từ khóa SQL cục bộ để phản hồi nhanh.

Nghiệm thu trên XML và SQL bằng dữ liệu mẫu. Kiểm tra Tab, Esc, đổi vị trí con trỏ hoặc tài liệu, văn bản có sẵn phía sau con trỏ, cùng khả năng tiếp tục dùng danh sách IntelliSense và snippet.

## Tải menu nhanh và menu Mobile

Nhấp mã `wcommand` trong cây Web hoặc kết quả tìm kiếm mở form sửa menu giống F3.

Ô tìm chức năng lọc thêm theo trường Main, gồm cả tên file đầy đủ hoặc một phần, không phân biệt hoa thường.

### Tiêu chí nghiệm thu form F3 Web

- **Thêm mới → Lưu** tạo một dòng `dbo.wcommand` và một dòng `dbo.command` trong cùng transaction SYS. Hai dòng dùng chung mã command và phải có giá trị khác NULL ở mọi cột sau khi ghi. Lỗi ghi, mặc định hoặc trigger tạo NULL khiến transaction rollback.
- Khi nhấn **Thêm mới** từ một menu có mã kết thúc bằng số, form giữ nguyên `wmenu_id0` của menu đang chọn và lấy `wmenu_id` kế tiếp cùng cấp bằng cách tăng hậu tố cuối, giữ độ rộng phần số; mã đã tồn tại phải được bỏ qua.
- Các hàng nhập liệu, Loại D/V/trống, ô tick Trạng thái và thanh nút trên cùng theo [hướng dẫn Menu ERP](docs/guides/ERP-MENU-EDITOR.vi.md).
- Kết quả lưu và xác nhận bỏ bản nháp dùng giao diện thông báo của ứng dụng.
- Script INSERT của Menu ERP xuất `smalldatetime` theo `dd/MM/yyyy` và `datetime` theo `dd/MM/yyyy HH:mm`, dùng `CONVERT` style 103 để SQL Server đọc đúng ngày.
- Generate Update dùng cùng định dạng cho INSERT sinh từ mục SQL Data.
- Form dùng được khi tài nguyên còn đang dò. Panel phải liệt kê file theo nhóm và mở từng bảng master/detail tìm được trong App DB, kèm cấu trúc và dữ liệu.

Khi profile có đường dẫn source, mở dự án và tải lại web.config dùng file web.config trong thư mục source đã lưu.

Chỉ hiện thanh Web / Mobile khi tải được cây menu Mobile có mục. Dự án chỉ có Web mở thẳng danh sách Web.

Đặc tả: [tối ưu tải menu và tích hợp Mobile](docs/specifications/ERP-MENU-PERFORMANCE-MOBILE.vi.md). Đã triển khai cache/gộp request, giảm lượt SQL Web, ưu tiên Web trước khi kiểm tra Mobile ở nền, adapter `dbo.dvcommand`, tìm trong bộ nhớ và tra source Mobile bằng `sysid`. F3/F12 vẫn chỉ dành cho Web. Còn nghiệm thu baseline LAN, SQL Server ERP thật và Customize Mobile.

## Tạo danh mục ERP

- Mở được từ nhóm SQL & dữ liệu hoặc từ menu chuột phải trên cây Chức năng Web. Dùng controller mẫu cùng dự án để thu thập Main, Grid, Dir, Filter và controller chi tiết.
- Có ánh xạ bảng/cột, đổi controller, xem trước từng file và xuất gói mới. Gói giữ đường dẫn tương đối và encoding; không ghi vào database hoặc ghi đè source mẫu. Thay đổi mẫu sau preview phải yêu cầu xem lại.
- Thiết kế bảng SQL vẫn khả dụng trong cùng lệnh. Xem [đặc tả Tạo danh mục](docs/specifications/CATALOG-TABLE-DESIGNER.vi.md).
- Tạo từ mô tả nhận dòng đầu là tên danh mục và mỗi dòng sau theo mẫu `Tên trường: kiểu, ràng buộc`. Quy ước mặc định: mã `char(16)`, chuỗi `nvarchar(128)`, số `int`, số thập phân/tiền `numeric(19,5)`, trạng thái `char(1)` mặc định `1`; kỳ/năm được tách thành hai trường `int`.
- Thanh chế độ và thanh Xem trước/Tạo hoặc Xuất source cố định trong modal; chỉ phần nội dung cuộn. Bảng duyệt có chiều cao cố định, header dính và dùng dropdown LSCode trên top-layer. Lỗi, trạng thái và xác nhận bỏ nháp không dùng hộp thoại hệ thống.

Batch kiểm tra `dbo.dvcommand` phải chạy được trên các SYS FAST cũ: dùng `RAISERROR + RETURN`, không dùng cú pháp `THROW` yêu cầu SQL Server 2012 trở lên.
# Điều hướng XML và quản lý yêu cầu

Trong **View All** của QLYC, chọn **Xuất mẫu Excel**, điền danh sách rồi dùng **Import Excel**. Bảng nhóm và lọc theo mã bộ phận. Hai ô chọn điều khiển Số yêu cầu và Số lượng dưới mỗi kỳ. Tiêu đề cột sắp xếp tăng, giảm rồi trả về thứ tự nguồn trong từng nhóm.

QLYC dùng `ConnectionStrings.QLYC` trong `appsettings.json` cạnh tệp thực thi. Dự án Desktop cung cấp tệp mẫu trống và publish giữ tệp đã có ở thư mục đích. Danh sách yêu cầu, Category và View All dùng cùng kết nối. Ô **Hiển thị phần thập phân** mặc định tắt ở mỗi lần mở QLYC. Khi tắt, phần nguyên được hiển thị, còn sắp xếp và tổng vẫn tính theo số gốc.

Khi `ConnectionStrings.QLYCEncrypted` có giá trị, QLYC ưu tiên chuỗi mã hóa FCode và giải mã trong bộ nhớ. Cấu hình `QLYC` dạng chuỗi kết nối trực tiếp vẫn dùng được.

Sheet đầu tiên của tệp `.xlsx` có tiêu đề `ma_bp`, `ma_nv`, `ten_nv` theo thứ tự dưới đây. `ma_nv` là mã người xử lý trong dữ liệu QLYC. Mẫu định dạng cột dưới dạng văn bản để giữ số 0 đầu mã. LSCode kiểm tra trùng sau khi bỏ khoảng trắng hai đầu và bỏ phân biệt hoa/thường. Tệp lỗi giữ nguyên danh sách đang dùng. Khi import thành công, LSCode thêm mã mới và ghi đè bộ phận, tên của mã đã có, đồng thời giữ các mã vắng mặt trong tệp. Thông báo nhập hiển thị số nhân viên trong lần nhập vừa hoàn tất.

Hai hàng tiêu đề bảng luôn hiển thị khi cuộn dọc. Cột mã và tên đã ghim vẫn hiển thị khi cuộn ngang. Vùng bảng có thanh cuộn theo các chiều mà dữ liệu vượt khung.

```tsv
ma_bp	ma_nv	ten_nv
KT	NV001	Nguyễn Văn An
KT	NV002	Trần Minh Bình
```

Thống kê mở ở bộ phận **LTHO** và chỉ hiển thị người có bộ phận trong danh sách đã import. Sau khi import, bộ lọc trở về LTHO. Hai nút icon nhập/xuất mẫu Excel nằm trên thanh công cụ. Bảng cuộn đến tháng hiện tại, mặc định ghim mã và tên nhân viên, cho phép kéo chọn vùng và Ctrl+C để sao chép. Dòng đầu mỗi bộ phận có màu nhận diện. Bật cả hai ô để xem số yêu cầu bên trái và số lượng bên phải trong từng tháng, Tổng và TB.

Ctrl+G trong XML ERP hiển thị TAG và DETAIL với màu nhận diện cho từng nhóm. Nhóm fields có Start tại field đầu tiên và End tại field cuối cùng. Nhóm views liệt kê các view theo `id`. Nhóm command liệt kê sự kiện theo thứ tự nguồn, script chỉ liệt kê tên hàm JavaScript, và css có End/Start. Không đưa `items` hoặc `text` vào danh sách điều hướng. Chọn một mục để nhảy tới vị trí tương ứng trong buffer đang sửa.

Danh sách Ctrl+G lấy trực tiếp từ buffer đang sửa và hỗ trợ tìm nhanh, mũi tên, Enter, Esc; không đọc lại nội dung cũ từ đĩa.

F12 tại tham chiếu entity XML mở một callout neo gần vị trí con trỏ, không che toàn bộ editor bằng modal. Callout ghi tên entity và đường dẫn nguồn, mặc định chỉ hiển thị đúng giá trị hoặc nội dung file mà entity tham chiếu. F12 tiếp tục hoạt động trong callout, kể cả khi khai báo entity con chỉ có ở DTD của file XML gốc; mỗi lần điều hướng mở thêm một callout con lệch theo tầng và giữ nguyên chuỗi callout cha. Đóng callout lá chỉ đóng callout đó, còn đóng một callout cha đóng toàn bộ nhánh hậu duệ. Tùy chọn **Hiện toàn bộ file** chuyển sang nội dung nguồn đầy đủ; **Mở trong tab** và Ctrl+F12 giữ luồng điều hướng toàn file. Khi còn ít nhất một callout, nền ứng dụng không cuộn hoặc nhận thao tác chuột; nội dung trong các callout vẫn cuộn bình thường.

Ctrl+Alt+C mở ô lệnh độc lập. Nhập `@@` rồi Enter mở QLYC. Người dùng chọn kết nối, người xử lý và khoảng ngày; nút **View All** mở bảng **Request Processing Statistics** chỉ đọc theo năm, gồm số yêu cầu và số lượng theo tháng/tổng/trung bình. Ưu tiên cấu hình `Qlcv` tương thích FCode nếu có, đồng thời cho phép dùng kết nối LSCode để tính năng không phụ thuộc ứng dụng FCode. Không nhúng tài khoản, mật khẩu hay danh sách nhân viên/phòng ban cá nhân vào mã nguồn.

### Nâng cấp QLYC — 27/11/2026

- Lần đầu mở QLYC, ô **Người xử lý** dùng tên người sử dụng lưu từ luồng **Dự án của bạn** và **Đồng bộ**. Người dùng vẫn có thể sửa hoặc xóa bộ lọc này. Khi chưa lưu tên, ô để trống.
- **View All** sử dụng kết nối đang chọn trên màn danh sách. Thanh điều kiện của thống kê chỉ hiện năm và các nút xem thống kê, quay lại QLYC. Bộ lọc bộ phận, ghim cột và hai ô chọn chỉ số vẫn dùng được trong bảng.
- Mỗi bộ phận có một dòng **Tổng bộ phận** sau các dòng nhân viên. Dòng tổng cộng số của từng cột đang hiển thị trong phạm vi bộ phận, gồm tháng, Tổng và TB. Việc lọc, sắp xếp và ẩn chỉ số phải giữ số liệu đúng với nhóm.
- Khối **Category** nằm cạnh danh sách yêu cầu ở màn rộng và xếp dưới danh sách ở màn hẹp. Sau khi tải danh sách, khối mở dữ liệu của yêu cầu đầu tiên. Khi chọn yêu cầu khác, khối hiển thị năm cột chỉ đọc **Chọn**, **Đầu mục**, **Số lượng**, **Lập trình** và **Tester** của yêu cầu đó, kể cả khi truy vấn trước hoàn tất muộn. Tải lại danh sách cũng tải lại đầu mục. Hiện trạng thái đang tải, rỗng hoặc lỗi ngay trong khối Category.

Gợi ý biến `@@` trong SQL nhúng tiếp tục là thao tác trong editor, tách biệt với ô lệnh Ctrl+Alt+C.

### IntelliSense trong editor XML theo FcodeViewer

- Dùng nội dung đang sửa và vị trí con trỏ trong `.xml` hoặc `.f` để chọn nhóm gợi ý XML, SQL, JavaScript hoặc CSS. Hỗ trợ gọi bằng **Ctrl+Space**, lọc theo phần đang nhập và chèn bằng **Enter** hoặc **Tab**.
- Trong markup XML, gợi ý cấu trúc, thuộc tính, giá trị và field theo vị trí đang soạn. Nhận ra tài liệu đang gõ dở, tránh gợi ý trong comment và chỉ thay thế phần từ hoặc snippet mà người dùng đang nhập.
- Trong khối nhúng, gợi ý đúng ngôn ngữ. SQL dùng quy tắc biến cục bộ, bảng tạm, biến FAST và metadata của kết nối nếu có. JavaScript gợi ý thành viên FAST và gợi ý field từ tài liệu trong chuỗi đối số của `f.`, `g.` và các tên đối tượng cùng nhóm. CSS gợi ý tên thuộc tính và mẫu khai báo có chỗ nhập giá trị.
- Giữ vùng chèn, cặp dấu bao quanh và các vị trí dừng của snippet khi chấp nhận gợi ý. Việc đổi nội dung, chuyển tài liệu hoặc hủy gợi ý phải loại kết quả thuộc ngữ cảnh cũ.

Phạm vi phiên bản này là gợi ý và chèn từ editor XML theo ngữ cảnh tự động. FcodeViewer còn có nút đổi ngôn ngữ gợi ý trên thanh công cụ, cửa sổ sửa danh mục snippet và các lệnh sinh cấu trúc `<f.…`, `<fx.…`, `<l.…` từ `header.xml`.

## Hoàn thiện workspace, snippet và Table Tool — 18/11/2026

Hộp chọn dự án có thể hiện trước khi tải snippet. Khi chọn dự án, việc đọc bản nháp chưa lưu chạy đồng thời với mở dự án. Bản nháp vẫn được khôi phục sau khi áp dụng ngữ cảnh dự án.

Từ phiên bản 1.1.9, updater so sánh phiên bản trước, rồi đến số bản dựng khi phiên bản bằng nhau. Gói cũ không có số bản dựng được xem là bản dựng 0. Cài đặt hiển thị số bản dựng và vẫn yêu cầu xác nhận cài. Updater chỉ áp dụng gói đúng kiểu cài đặt có SHA-256 hợp lệ và số bản dựng khớp metadata. Cả bản portable lẫn bản cài đều từ chối cài lại cùng bản dựng hoặc hạ bản dựng.

LSCode đóng gói danh mục `viewsrcsnippet.xml` cho JavaScript trong View XML. Trên máy không có mục `cl` trong danh mục FCode cục bộ, IntelliSense vẫn gợi ý `console.log(...)` từ danh mục đi kèm.

Sau khi chọn dự án, WebView tải kết nối App/Sys một lần để tra danh sách đơn vị cơ sở. Menu Web/Mobile, danh sách đối tượng DB và snippet vẫn được tải khi tính năng tương ứng cần dùng. Trong Generate Update, loại menu D/V dùng nút **Tìm thêm** để dò source đầy đủ. Menu báo cáo tự dò sau khi có source chính. Người dùng có thể tạo gói từ File Path và SQL đã nhập trong lúc cây Source ERP đang tải.

- Cây File phải hiện file ASPX dưới `Main` khi thư mục tồn tại, kể cả link menu chứa thư mục ảo; chọn menu vẫn chỉ dựng cây và không tự mở file Main.
- Các mẫu SQL legacy có khóa `ss...` không trộn vào completion tên bảng/cột nữa mà xuất hiện trong tab Snippet. Biến session `@@...` dùng chung nguồn `sqlsnippet.xml`, không duy trì danh sách hard-code riêng trong WebView.
- Mọi vùng chọn database có nút sao chép tên database hiện tại; phản hồi dùng thông báo nội bộ.
- Tại Cấu trúc và dữ liệu, F5 chạy truy vấn và Home/End đi tới ô đầu/cuối của dòng đang chọn. Ctrl+G mở Go To và đặt con trỏ vào ô Tên trường. Danh sách gợi ý hiển thị nổi và có thể cuộn. Enter hoặc Nhận chuyển vùng chọn đến cột tương ứng.

Bản publish chạy trực tiếp mặc định phải là Windows x64 self-contained, không yêu cầu cài .NET Desktop Runtime. Người dùng phải giữ nguyên thư mục publish và máy vẫn cần Microsoft Edge WebView2 Runtime.

## Check Mail — gửi thư thử qua SMTP

Mục tiêu là giúp người cấu hình ERP kiểm tra một cấu hình SMTP từ LSCode, độc lập với kết nối SQL. Ảnh tham chiếu xác định các trường và thứ tự thao tác.

**Tiêu chí nghiệm thu**

- Từ Ctrl+Shift+P, tìm được công cụ bằng “Check Mail” hoặc “Kiểm tra gửi mail”. Mở lại lệnh đưa người dùng về tab đã mở. Chỉ tải màn hình khi mở công cụ.
- Form có máy chủ, cổng và chế độ bảo mật. Khối người gửi có email, tên hiển thị, tài khoản, mật khẩu và nút hiện/ẩn. Khối người nhận có To, Cc và Bcc, hỗ trợ nhiều địa chỉ. Bên dưới là tiêu đề, lựa chọn Text/HTML, nội dung, kết quả và nút Gửi thử. Khi thu hẹp cửa sổ, hai khối địa chỉ xếp dọc theo thứ tự nhập.
- Mỗi lần bấm Gửi thử hợp lệ chỉ gửi một thư. Hiển thị lỗi ngay tại trường sai. Khi đang gửi, khóa thao tác gửi lặp. Kết quả phân biệt lỗi kết nối, TLS, xác thực, địa chỉ bị từ chối và máy chủ đã tiếp nhận thư. Việc tiếp nhận chỉ xác nhận giao dịch SMTP, chưa xác nhận thư đến hộp thư người nhận.
- Dùng theme hiện tại. Che mật khẩu mặc định, chỉ giữ trong bộ nhớ khi tab đang mở. Nhật ký và dữ liệu khôi phục phiên phải loại thông tin xác thực và nội dung thư.

## Chẩn đoán khai báo controller ERP — 23/11/2026

Khi người dùng bấm **Tìm thêm** trong cây File, LSCode kiểm tra các file `.f` và `.xml` thuộc controller chính và controller con đã dò được, rồi hiện thông báo lỗi đầu tiên với tên khai báo, vị trí và đường dẫn. File có lỗi khai báo phải được tô đỏ trong cây. File hợp lệ và file chỉ có cảnh báo semantic không bị tô đỏ.

Khi mở file lỗi, editor hiển thị một thanh đỏ cố định phía trên nội dung, gồm thông báo, dòng, cột và đường dẫn file. Kết quả phải theo từng document nên hai pane editor không ghi đè cảnh báo của nhau. Việc sửa source dùng buffer chưa lưu; thanh đỏ, marker và màu đỏ của file chỉ biến mất sau khi parser xác nhận khai báo đã hợp lệ, rồi xuất hiện lại nếu lỗi được tạo lại.

Phạm vi hiện tại phát hiện lỗi XML/DTD, đặc biệt entity chưa khai báo như `&zHRMListCreate;`. Các entity này có thể chứa đoạn hàm JavaScript/SQL nhúng theo cấu trúc FAST. Phân tích tĩnh mọi lời gọi hàm JavaScript toàn cục không thuộc tiêu chí của đợt này vì cần mô hình riêng cho runtime FAST và các thư viện ngoài.

## Debug SQL trong Profiler — 07/12/2026

- SQL Profiler có icon bật/tắt Debug SQL. Lần đầu mở ứng dụng và khi chưa tùy chỉnh, Debug luôn tắt; nhấp trái icon chỉ đổi tạm trong phiên. Nhấp phải icon hoặc dùng Cài đặt để lưu rõ một trong ba lựa chọn **Luôn bật**, **Luôn tắt**, **Mặc định (Tắt)**; chỉ lựa chọn này mới được giữ cho lần mở sau.
- Khi Debug SQL đang bật, một lượt F5 bị lỗi cú pháp/biên dịch phải tự chạy lại đúng batch lỗi một lần; không chạy lại những batch trước đã có thể commit. Lỗi runtime hoặc lỗi phát sinh bên trong procedure không tự replay để tránh lặp thao tác ghi. Khi tắt, F5 chỉ chạy một lần, editor không gắn marker debug và Profiler không dùng màu debug cho cặp source/lỗi.
- Lượt debug dùng `READ UNCOMMITTED` ở cấp session, không sửa chuỗi SQL bằng cách chèn `WITH (NOLOCK)`. Dòng lỗi thuộc batch được tô đỏ; lỗi nằm trong procedure phải hiện tên procedure và số dòng do server trả về.
- SQL đang chọn trực tiếp trong Profiler vẫn có nút **Chạy lại để debug** riêng vì thao tác này có thể gọi lại `EXEC` hoặc DML có side effect.
- Tùy chọn riêng cho phép các lượt `sql.execute` của editor và công cụ SQL dùng `READ UNCOMMITTED`. Giao diện phải cảnh báo chế độ này có thể đọc dữ liệu chưa commit; thao tác ghi vẫn chịu khóa ghi của SQL Server.

## Nguồn controller được tham chiếu qua entity — 10/12/2026

Khi chọn một menu ERP, cây File phải xếp các nhánh chính theo **Dir → Filter → Grid → Lookup → Report** và lượt tải đầu tiên phải đọc các khai báo entity/DOCTYPE của source trực tiếp. Nếu entity gọi một controller có hậu tố `Filter`, cây phải tải cả họ `Form`, `MultiForm`, `Grid`, `MultiGrid`, `Lookup` chung tiền tố, gồm các file `.f` và `.xml` hiện có. Bộ dò đồng thời theo các quan hệ ngược `CheckRelativeParameter`, `ParentController`, controller được gọi qua entity và các tham chiếu controller có định danh đầy đủ để đưa các file lấy dữ liệu từ phiếu vào ngay khi bấm menu. Ví dụ `SVIssueFilter` kéo theo `SVIssueForm`, `SVIssueMultiForm`, `SVIssueGrid`, `SVIssueMultiGrid` và `SVIssueLookup` nếu source hiện có. Việc này không yêu cầu người dùng bấm **Tìm thêm**; nút đó chỉ tiếp tục dò include sâu và các tài nguyên mở rộng.

## Tab nhóm controller — 11/12/2026

Thanh tab tài liệu hiển thị một tab nhóm theo tên controller/menu và số file. Mỗi nhóm có màu nền riêng để phân biệt nhanh với nhóm khác và với tab file thường. Khi nhấn tab nhóm, các file liên quan mở thành một hàng tab phụ ngay bên dưới; nhấn lại sẽ thu gọn. Tab phụ vẫn giữ thao tác mở, đóng, chọn file và menu chuột phải bỏ nhóm như trước.

## Mở chương trình — Host cố định — 11/12/2026

Click trái nút **Mở chương trình** luôn đọc **Web Host 2** rồi mở bằng trình duyệt hệ thống. Click phải mở đúng hai lựa chọn: **Mở chương trình** và **Mở với user mặc định**. Lựa chọn thứ hai cũng dùng Web Host 2 và tài khoản đã lưu riêng theo dự án và user Windows; nút bánh răng cạnh lựa chọn này mở form nhập tên đăng nhập/mật khẩu và lưu bằng Windows DPAPI, không ghi mật khẩu vào `settings.json` hay URL. Nút **Cài Extension** mở Chrome Extensions và thư mục Chromium để người dùng chọn **Load unpacked** một lần. Sau khi cài, chuột trái icon extension sẽ mở popup native dưới icon; nếu web chưa có user theo phiên, popup hiện form tên đăng nhập/mật khẩu và nút **OK**, sau đó xóa cookie, chuyển thẳng về `Main/Login.aspx`, nạp user và đăng nhập rồi tự đóng. Menu chuột phải chọn **Cài đặt** sẽ mở popup native ở chế độ quản lý. Popup có ON/OFF, tìm phiên gần đây và nút xóa cookie thủ công. Tiện ích LSCode điền tài khoản, tự chọn **Đơn vị** đầu tiên có giá trị, bấm **Nhận** và tự xác nhận **Có** khi FAST cảnh báo tài khoản đang được sử dụng; extension vẫn chấp nhận chuyển hướng giữa hai host khi cùng phân hệ.

Nút **Mở với user mặc định** phải dùng được tài khoản đã lưu cho cả trang FAST /Main/login và /Main/Login.aspx, kể cả khi máy chủ chuyển hướng giữa hai địa chỉ.

Menu Mobile tìm source chính và source liên quan trong Đường dẫn Mobile của dự án. Khi trường này trống, dùng workspace hiện tại.

Khi chưa cấu hình Đường dẫn Mobile, LSCode dò thêm App_Mobile và App_Service cùng cấp với workspace và dùng App_Data/Controllers/Mobile để tìm controller. Ưu tiên App_Mobile nếu cả hai thư mục cùng có controller Mobile.
