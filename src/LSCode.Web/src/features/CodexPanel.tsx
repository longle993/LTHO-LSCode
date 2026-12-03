import { useEffect, useRef, useState } from "react";
import { Bot, Check, Copy, LogIn, Send, Square, Trash2 } from "lucide-react";
import { operation, request, writeClipboard } from "../bridge";
import { Button, Modal } from "../ui";

type CodexStatus = {
  available: boolean;
  loggedIn: boolean;
  detail: string;
  executable?: string | null;
};
type CodexReply = { threadId: string; message: string };
type ChatMessage = { role: "user" | "assistant"; text: string };

export function CodexPanel({ workspace, activePath, activeText, onClose, onStatus }: {
  workspace: string;
  activePath?: string | null;
  activeText?: string;
  onClose: () => void;
  onStatus: (message: string) => void;
}) {
  const [status, setStatus] = useState<CodexStatus>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [threadId, setThreadId] = useState("");
  const [busy, setBusy] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number>();
  const activeOperation = useRef<ReturnType<typeof operation<CodexReply>>>();
  const scroll = useRef<HTMLDivElement>(null);

  async function refreshStatus() {
    setError("");
    try { setStatus(await request<CodexStatus>("codex.status")); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  }
  useEffect(() => { void refreshStatus(); }, []);
  useEffect(() => scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" }), [messages, busy]);

  async function login() {
    setLoggingIn(true);
    setError("");
    try {
      const next = await request<CodexStatus>("codex.login");
      setStatus(next);
      onStatus("Đã đăng nhập Codex bằng ChatGPT");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setLoggingIn(false); }
  }

  async function send() {
    const question = prompt.trim();
    if (!question || busy) return;
    setPrompt("");
    setError("");
    setMessages((current) => [...current, { role: "user", text: question }]);
    setBusy(true);
    const op = operation<CodexReply>("codex.chat", {
      workspace,
      prompt: question,
      threadId,
      activePath: activePath ?? "",
      activeText: activeText ?? "",
    }, 10 * 60 * 1000);
    activeOperation.current = op;
    try {
      const reply = await op.promise;
      setThreadId(reply.threadId);
      setMessages((current) => [...current, { role: "assistant", text: reply.message }]);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      if (/cancel|cancell|hủy/i.test(message)) onStatus("Đã dừng Codex");
      else setError(message);
    } finally {
      if (activeOperation.current === op) activeOperation.current = undefined;
      setBusy(false);
    }
  }

  function close() {
    void activeOperation.current?.cancel().catch(() => {});
    onClose();
  }

  return (
    <Modal title="Codex trong LSCode" wide className="codex-modal" onClose={close}>
      <div className="codex-shell">
        <div className="codex-status">
          <span className={`codex-status-dot ${status?.loggedIn ? "online" : ""}`} />
          <div>
            <strong>{!status ? "Đang kiểm tra Codex" : status.loggedIn ? "Codex đã sẵn sàng" : status.available ? "Cần đăng nhập ChatGPT" : "Chưa tìm thấy Codex"}</strong>
            <span>{status?.detail ?? "Đang kiểm tra Codex trên máy…"}</span>
          </div>
          {status?.available && !status.loggedIn && (
            <Button variant="primary" disabled={loggingIn} onClick={() => void login()}>
              <LogIn size={15} />{loggingIn ? "Đang mở trình duyệt…" : "Đăng nhập bằng ChatGPT"}
            </Button>
          )}
          {status?.loggedIn && messages.length > 0 && (
            <Button variant="ghost" onClick={() => { setMessages([]); setThreadId(""); setError(""); }}>
              <Trash2 size={15} /> Cuộc trò chuyện mới
            </Button>
          )}
        </div>

        {!status?.loggedIn ? (
          <div className="codex-empty">
            <Bot size={38} strokeWidth={1.4} />
            <h3>Hỏi Codex ngay trong dự án</h3>
            <p>LSCode dùng phiên đăng nhập ChatGPT của Codex trên máy. Ứng dụng không đọc hoặc lưu API key và token.</p>
            {!status?.available && <p>Hãy cài hoặc mở ứng dụng Codex, sau đó mở lại cửa sổ này.</p>}
          </div>
        ) : (
          <>
            <div className="codex-context">
              <span>Chế độ chỉ đọc</span>
              <span>{activePath ? `Ngữ cảnh: ${activePath.split(/[\\/]/).at(-1)}` : "Ngữ cảnh: toàn dự án"}</span>
            </div>
            <div className="codex-messages" ref={scroll}>
              {!messages.length && (
                <div className="codex-empty compact">
                  <Bot size={32} strokeWidth={1.4} />
                  <h3>Bạn muốn tìm hiểu gì?</h3>
                  <p>Hỏi về source đang mở, SQL, entity hoặc luồng nghiệp vụ trong workspace.</p>
                </div>
              )}
              {messages.map((message, index) => (
                <article key={index} className={`codex-message ${message.role}`}>
                  <div className="codex-message-heading">
                    <strong>{message.role === "user" ? "Bạn" : "Codex"}</strong>
                    {message.role === "assistant" && (
                      <button title="Sao chép" onClick={() => void writeClipboard(message.text).then(() => {
                        setCopied(index); window.setTimeout(() => setCopied(undefined), 1500);
                      })}>{copied === index ? <Check size={14} /> : <Copy size={14} />}</button>
                    )}
                  </div>
                  <div>{message.text}</div>
                </article>
              ))}
              {busy && <div className="codex-thinking"><span /><span /><span /> Codex đang đọc dự án…</div>}
            </div>
            <div className="codex-composer">
              <textarea
                value={prompt}
                rows={3}
                autoFocus
                placeholder="Hỏi Codex về source hiện tại…"
                disabled={busy}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); }
                }}
              />
              {busy ? (
                <Button variant="secondary" onClick={() => void activeOperation.current?.cancel()}><Square size={14} /> Dừng</Button>
              ) : (
                <Button variant="primary" disabled={!prompt.trim() || !workspace} onClick={() => void send()}><Send size={15} /> Gửi</Button>
              )}
            </div>
          </>
        )}
        {error && <div className="codex-error" role="alert">{error}</div>}
      </div>
    </Modal>
  );
}
