# Tích hợp Codex trong LSCode

## Quyết định

LSCode dùng Codex CLI cài trên máy và phiên **Sign in with ChatGPT** do Codex quản lý. LSCode không đọc, sao chép hoặc lưu access token/API key. Cách này giữ xác thực trong sản phẩm OpenAI và cho phép người dùng dùng quyền Codex gắn với tài khoản ChatGPT hiện có.

Backend `CodexCliAgent` tìm `codex.exe` theo `LSCODE_CODEX_PATH`, PATH, rồi `%LOCALAPPDATA%\OpenAI\Codex\bin`. `codex login status` cung cấp trạng thái; `codex login` mở luồng đăng nhập chính thức. Hội thoại chạy bằng `codex exec --json --sandbox read-only`; lần hỏi tiếp dùng `codex exec resume` với thread ID trả về từ JSONL. Cả lượt mới và lượt tiếp tục đặt cấu hình chỉ đọc và không yêu cầu phê duyệt nâng quyền.

## Phạm vi bản đầu

- Cửa sổ Codex mở từ biểu tượng robot hoặc `Ctrl+Alt+I`.
- Gửi workspace, đường dẫn file đang mở và tối đa 24.000 ký tự nội dung editor.
- Trả lời tiếng Việt, giữ hội thoại, sao chép kết quả, dừng yêu cầu và tạo hội thoại mới.
- Sandbox chỉ đọc và prompt hệ thống cấm sửa file/thao tác thay đổi dữ liệu.
- Chưa stream token và chưa áp dụng diff vào editor.

## Kiểm chứng 28/11/2026

Máy phát triển dùng `codex-cli 0.171.0-alpha.13`; `codex login status` trả `Logged in using ChatGPT`. Kiểm tra tích hợp chạy một lượt mới và một lượt tiếp tục cùng thread qua `CodexCliAgent`, đều nhận đủ `thread.started` và `agent_message`. Production build React/Vite đạt; 133 WebView checks, 156 Core checks và 12 smoke WebView2 trên bản Windows x64 self-contained đạt. Bản chạy được cập nhật tại `artifacts/publish-webview/LSCode.WebView.exe`. Luồng login mới vẫn cần nghiệm thu trên máy chưa đăng nhập.
