import { useEffect, useRef, useState } from "react";
import { Copy, FileCode2, FolderOpen, Square } from "lucide-react";
import { operation, request, writeClipboard, type DocumentInfo, type Target } from "../bridge";
import { applyEditorTheme, monaco } from "../editor";
import { Button, Select } from "../ui";
import { useTask } from "./useTask";

type DefinitionStatus = "readable" | "encrypted" | "unavailable" | "missing" | "unsupported" | "invalid";
type Definition = {
  name: string;
  schema: string | null;
  objectName: string | null;
  type: string | null;
  status: DefinitionStatus;
  definition: string | null;
};
const statuses: Record<DefinitionStatus, string> = {
  readable: "Đọc được",
  encrypted: "Đã mã hóa",
  unavailable: "Cần quyền xem",
  missing: "Không tìm thấy",
  unsupported: "Chưa hỗ trợ",
  invalid: "Tên không hợp lệ",
};
const messages: Partial<Record<DefinitionStatus, string>> = {
  encrypted: "Định nghĩa đã được mã hóa. Bạn có thể mở tệp .sql gốc nếu có mã nguồn triển khai.",
  unavailable: "SQL Server không trả về định nghĩa. Kiểm tra quyền VIEW DEFINITION của tài khoản đang kết nối.",
  missing: "Kiểm tra tên, database đang chọn và quyền xem metadata.",
  unsupported: "Có thể tra định nghĩa của procedure, function, view và trigger T-SQL.",
  invalid: "Dùng tên đối tượng hoặc tên hai phần, ví dụ dbo.usp_DonHangTheoNgay.",
};
const types: Record<string, string> = {
  P: "Stored procedure",
  V: "View",
  FN: "Function",
  IF: "Function",
  TF: "Function",
  TR: "Trigger",
};

function displayName(result: Definition) {
  return result.schema && result.objectName ? result.schema + "." + result.objectName : result.name;
}

const cacheKey = "lscode.decrypt-sql.inputs";
function readInputs() {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey) ?? "{}");
    return {
      names: typeof cached.names === "string" ? cached.names : "",
      server: typeof cached.server === "string" ? cached.server : "",
      user: typeof cached.user === "string" ? cached.user : "",
      trustCertificate: cached.trustCertificate === true,
      database: typeof cached.database?.server === "string" && typeof cached.database?.name === "string"
        ? { server: cached.database.server as string, name: cached.database.name as string } : undefined,
    };
  } catch {
    return { names: "", server: "", user: "", trustCertificate: false, database: undefined };
  }
}

function SqlPreview({ text, theme, fontSize }: { text: string; theme: string; fontSize?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor>();
  useEffect(() => {
    const instance = monaco.editor.create(host.current!, {
      language: "sql",
      readOnly: true,
      automaticLayout: true,
      scrollBeyondLastLine: false,
      minimap: { enabled: false },
      occurrencesHighlight: "off",
      fontFamily: "Cascadia Code, Consolas, monospace",
      fixedOverflowWidgets: true,
      ariaLabel: "Định nghĩa SQL",
    });
    editor.current = instance;
    return () => {
      instance.dispose();
      editor.current = undefined;
    };
  }, []);
  useEffect(() => {
    editor.current?.setValue(text);
    editor.current?.setScrollTop(0);
    editor.current?.setScrollLeft(0);
  }, [text]);
  useEffect(() => applyEditorTheme(theme), [theme]);
  useEffect(() => editor.current?.updateOptions({ fontSize }), [fontSize]);
  return <div className="definition-editor" ref={host} />;
}

export function SqlDefinitionTool({ theme, fontSize, onOpen }: {
  theme: string;
  fontSize?: number;
  onOpen: (text: string, name: string, target: Target) => void;
}) {
  const [cached] = useState(readInputs);
  const [names, setNames] = useState(cached.names);
  const [batch, setBatch] = useState<{ targetId: string; results: Definition[] }>();
  const [index, setIndex] = useState(0);
  const [sources, setSources] = useState<Record<number, DocumentInfo>>({});
  const [copied, setCopied] = useState(false);
  const [server, setServer] = useState(cached.server);
  const [user, setUser] = useState(cached.user);
  const [password, setPassword] = useState("");
  const [trustCertificate, setTrustCertificate] = useState(cached.trustCertificate);
  const [rememberedDatabase, setRememberedDatabase] = useState(cached.database);
  const [login, setLogin] = useState<{ connection: Target; databases: string[] }>();
  const [databaseTarget, setDatabaseTarget] = useState<Target>();
  const task = useTask();
  const pending = useRef<{ cancel: () => Promise<unknown> }>();
  const target = databaseTarget;
  const results = batch?.targetId === target?.id ? batch?.results : undefined;
  const selected = results?.[index];
  const source = selected ? sources[index] : undefined;
  const text = source?.text ?? selected?.definition;
  const searching = task.busy && pending.current !== undefined;

  useEffect(() => () => { void pending.current?.cancel().catch(() => {}); }, []);
  useEffect(() => {
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ names, server, user, trustCertificate, database: rememberedDatabase }));
    } catch {
      // This tool also works when local storage is unavailable.
    }
  }, [names, server, user, trustCertificate, rememberedDatabase]);

  async function selectDatabase(connection: Target, database: string) {
    setDatabaseTarget(await request<Target>("sql.selectDatabase", { targetId: connection.id, database }));
    setRememberedDatabase({ server: connection.server, name: database });
    setBatch(undefined);
    setSources({});
    setCopied(false);
  }

  function lookup() {
    if (!target || !names.trim() || task.busy) return;
    setBatch(undefined);
    setSources({});
    setCopied(false);
    setIndex(0);
    void task.run(async () => {
      const op = operation<Definition[]>("schema.definitions", { targetId: target.id, names }, 30_000);
      pending.current = op;
      try {
        setBatch({ targetId: target.id, results: await op.promise });
      } finally {
        pending.current = undefined;
      }
    });
  }

  function openSource() {
    setCopied(false);
    void task.run(async () => {
      const file = await request<DocumentInfo | null>("document.open", { sqlOnly: true });
      if (!file) return;
      await request("document.close", { id: file.id });
      if (!file.name.toLowerCase().endsWith(".sql")) throw new Error("Chọn tệp có phần mở rộng .sql.");
      setSources(current => ({ ...current, [index]: file }));
    });
  }

  return (
    <div className="definition-tool">
      <div className="definition-body">
        <div className="definition-sidebar">
          <form className="definition-form definition-login" aria-label="Kết nối SQL Server trực tiếp" onSubmit={event => {
            event.preventDefault();
            if (task.busy) return;
            setPassword("");
            void task.run(async () => {
              const connected = await request<{ connection: Target; databases: string[] }>("sql.connectDatabases", {
                server: server.trim(), user: user.trim(), password, trustCertificate, database: "master",
              });
              setLogin(connected);
              setDatabaseTarget(undefined);
              setBatch(undefined);
              setSources({});
              setCopied(false);
              if (rememberedDatabase?.server.toLowerCase() === connected.connection.server.toLowerCase() &&
                connected.databases.includes(rememberedDatabase.name)) {
                await selectDatabase(connected.connection, rememberedDatabase.name);
              }
            });
          }}>
            <label className="field">Instance Name<input required value={server} onChange={e => setServer(e.target.value)} /></label>
            <label className="field">Username<input required value={user} onChange={e => setUser(e.target.value)} /></label>
            <label className="field">Password<input type="password" autoComplete="off" value={password} onChange={e => setPassword(e.target.value)} /></label>
            <div className="definition-actions">
              <Button type="submit" variant="primary" disabled={task.busy}>Kết nối</Button>
              <label className="definition-trust"><input type="checkbox" checked={trustCertificate} onChange={e => setTrustCertificate(e.target.checked)} /> Tin cậy chứng chỉ máy chủ</label>
            </div>
          </form>
          <form className="definition-form" onSubmit={event => { event.preventDefault(); lookup(); }}>
            <div className="definition-target">
              <span className="definition-label">Kết nối</span>
              <Select label="Chọn database" value={databaseTarget?.database ?? ""} disabled={task.busy || !login?.databases.length} floating
                searchOptions="Tìm database"
                options={(login?.databases ?? []).map(database => ({ value: database, label: database }))}
                onChange={database => {
                  if (login) void task.run(() => selectDatabase(login.connection, database));
                }} />
            </div>
            <label className="definition-label" htmlFor="definition-names">Đối tượng SQL</label>
            <div className="definition-search">
              <input id="definition-names" value={names} onChange={event => setNames(event.target.value)}
                placeholder="dbo.usp_DonHang, dbo.vw_TonKho" disabled={task.busy} />
              <Button type={searching ? "button" : "submit"} variant="primary" className="definition-search-button"
                aria-label={searching ? "Dừng tra cứu" : undefined} title={searching ? "Dừng tra cứu" : undefined}
                disabled={!searching && (!target || !names.trim() || task.busy)}
                onClick={searching ? () => void pending.current?.cancel().catch(() => {}) : undefined}>
                {searching ? <Square size={13} fill="currentColor" aria-hidden="true" /> : "Tra cứu"}
              </Button>
            </div>
          </form>
          {task.error && <p className="form-error" role="alert">{task.error}</p>}
        <section className="definition-list" aria-label="Đối tượng tìm thấy">
          <header className="definition-heading">
            <h2>Đối tượng tìm thấy</h2>
            <span className="definition-meta" role="status">
              {results ? results.length + " đối tượng" : pending.current && task.busy ? "Đang tra cứu…" : ""}
            </span>
          </header>
          <div className="definition-rows">
            {results?.map((result, row) => (
              <button type="button" key={result.name} className="definition-row" aria-pressed={row === index}
                disabled={task.busy}
                onClick={() => {
                  setIndex(row);
                  setCopied(false);
                  task.clearError();
                }}>
                <span className="definition-object">{displayName(result)}
                  {result.type && <small>{types[result.type] ?? result.type}</small>}
                </span>
                <span className={"definition-result " + result.status}>{statuses[result.status]}</span>
              </button>
            ))}
          </div>
          {selected && text == null && <div className="definition-note">
            {messages[selected.status]}
            {selected.status === "encrypted" && (
              <Button type="button" disabled={task.busy} onClick={openSource}>
                <FolderOpen size={15} aria-hidden="true" />Mở tệp .sql gốc
              </Button>
            )}
          </div>}
        </section>
        </div>
        <section className="definition-preview" aria-label="Kết quả">
          <header className="definition-heading">
            <div className="definition-object">
              <h2>Kết quả</h2>
              {source && <span className="definition-meta">Nguồn · {source.name}</span>}
            </div>
            {text != null && selected && target && <div className="definition-actions">
              <Button type="button" disabled={task.busy} onClick={() => void task.run(async () => {
                await writeClipboard(text);
                setCopied(true);
              })}><Copy size={15} aria-hidden="true" />Sao chép</Button>
              <Button type="button" disabled={task.busy} onClick={() => onOpen(text, source?.name ?? displayName(selected) + ".sql", target)}>
                <FileCode2 size={15} aria-hidden="true" />Mở trong tab SQL
              </Button>
            </div>}
          </header>
          {text != null && <SqlPreview text={text} theme={theme} fontSize={fontSize} />}
          {copied && <p className="definition-feedback" role="status">Đã sao chép SQL.</p>}
        </section>
      </div>
    </div>
  );
}
