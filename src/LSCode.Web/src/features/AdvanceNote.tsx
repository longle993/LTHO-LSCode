import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Database, FileText, FolderOpen, PackageOpen, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { request } from "../bridge";
import ControllerExplorer from "../ControllerExplorer";
import { Button, ConfirmDialog, IconButton, WorkbenchNotice } from "../ui";

export type AdvanceNoteMenu = {
  id: string;
  caption: string;
  sysId: string;
  link: string;
  menuType?: string;
  menuKind?: "web" | "mobile";
  sequence?: number;
};

export type AdvanceNoteDataCapture = {
  sequence: number;
  database: "App" | "Sys";
  table: string;
  where: string;
};

type AdvanceNoteSql = { objects: string; data: string; topScript: string };
type AdvanceNoteItem = {
  id: string;
  title: string;
  status: string;
  details: string;
  menuId: string;
  menuCaption: string;
  menuKind?: "web" | "mobile";
  sysId: string;
  link: string;
  groupId?: string;
  groupName?: string;
  sourceFiles: string[];
  updatedAt: string;
  sql?: Record<string, AdvanceNoteSql>;
};

type AdvanceNoteDocument = { projectId: string; items: AdvanceNoteItem[]; filePath: string };
type SourceGroup = {
  link: string; sysId?: string; files: string[]; stores: string[]; menuType?: string; primaryFile: string;
  kind?: "web" | "mobile";
  state: "primary-loading" | "primary" | "loading" | "ready" | "incomplete";
};
type UpdateResult = { outputPath: string; fileCount: number; scriptFiles: string[] };
const emptySql = (): AdvanceNoteSql => ({ objects: "", data: "", topScript: "" });
const key = (value: string) => value.replaceAll("\\", "/").toLowerCase();

function isAllowedSource(path: string) {
  const parts = path.replaceAll("\\", "/").split("/").map(part => part.toLowerCase());
  return !parts.some(part => part === "dir" || part === "filter" || part === "grid") || path.toLowerCase().endsWith(".f");
}

export function AdvanceNote({
  active,
  projectId,
  projectName,
  root,
  databaseTargets,
  dataCapture,
  activeMenu,
  source,
  onLoadMenu,
  onFindMore,
  onCopy,
  onReveal,
  onDirtyChange,
  onStatus,
}: {
  projectId: string;
  projectName: string;
  root: string;
  databaseTargets: { App?: string; Sys?: string };
  dataCapture?: AdvanceNoteDataCapture;
  activeMenu?: AdvanceNoteMenu;
  active: boolean;
  source?: SourceGroup;
  onLoadMenu: (menu: AdvanceNoteMenu) => void;
  onFindMore?: () => void;
  onCopy: (text: string) => void;
  onReveal: (path: string) => void;
  onDirtyChange: (dirty: boolean) => void;
  onStatus: (message: string) => void;
}) {
  const [items, setItems] = useState<AdvanceNoteItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [grouping, setGrouping] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const [folder, setFolder] = useState("");
  const [query, setQuery] = useState("");
  const [sourceQuery, setSourceQuery] = useState("");
  const [appliedSourceQuery, setAppliedSourceQuery] = useState("");
  const [projectFiles, setProjectFiles] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<{ projectId: string; itemId: string; result: UpdateResult }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<AdvanceNoteItem>();
  const [database, setDatabase] = useState("App");
  const [saved, setSaved] = useState("[]");
  const pendingSave = useRef<{ serialized: string; promise: Promise<AdvanceNoteDocument> } | null>(null);
  const handledCapture = useRef(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    Promise.all([
      request<AdvanceNoteDocument>("advanceNote.load", { projectId }),
      request<string[]>("workspace.files", { path: root }),
    ]).then(([document, files]) => {
      if (!current) return;
      setSaved(JSON.stringify(document.items));
      setItems(document.items);
      setFolder(document.items[0]?.groupId ?? "");
      setSelectedId(document.items[0]?.id ?? "");
      setProjectFiles(files);
      onDirtyChange(false);
    }).catch(reason => current && setError((reason as Error).message))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [projectId, root]);

  const snapshot = useMemo(() => items.map(item => ({
    ...item,
    sourceFiles: item.sourceFiles.map(path => path.trim()).filter(Boolean),
  })), [items]);
  const serialized = JSON.stringify(snapshot);
  useEffect(() => {
    if (!loading) onDirtyChange(serialized !== saved);
  }, [serialized, saved, loading]);

  useEffect(() => {
    if (!dataCapture || loading || handledCapture.current === dataCapture.sequence) return;
    handledCapture.current = dataCapture.sequence;
    if (!selectedId || !items.some(item => item.id === selectedId)) {
      onStatus("Hãy tạo hoặc chọn một yêu cầu Generate Update trước khi nhấn Ctrl+D.");
      return;
    }
    const condition = dataCapture.where.trim() || "1=1";
    const entry = `${dataCapture.table}: ${condition}`;
    setItems(current => current.map(item => {
      if (item.id !== selectedId) return item;
      const previous = item.sql?.[dataCapture.database] ?? emptySql();
      const tableKey = dataCapture.table.toLowerCase();
      const lines = previous.data.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const index = lines.findIndex(line => {
        const separator = line.indexOf(":");
        return separator > 0 && line.slice(0, separator).trim().toLowerCase() === tableKey;
      });
      if (index >= 0) lines[index] = entry; else lines.push(entry);
      return {
        ...item,
        sql: { ...item.sql, [dataCapture.database]: { ...previous, data: lines.join("\n") } },
        updatedAt: new Date().toISOString(),
      };
    }));
    setDatabase(dataCapture.database);
    onStatus(`Đã lưu SQL Data ${dataCapture.database} · ${entry}`);
  }, [dataCapture?.sequence, loading, selectedId, items.length]);

  const selected = items.find(item => item.id === selectedId);
  const folders = new Map(items.filter(item => item.groupId).map(item => [item.groupId!, item.groupName]));
  const members = items.filter(item => item.groupId === folder);
  function selectItem(id: string) {
    setSelectedId(id);
    setPendingFiles([]);
    setEditingTitle(false);
    setAppliedSourceQuery("");
    setSourceQuery("");
  }
  function showFolder(id: string) {
    setFolder(id);
    setQuery("");
    selectItem(items.find(item => !id || item.groupId === id)?.id ?? "");
  }
  function finishGroup() {
    const id = crypto.randomUUID();
    const name = groupName.trim();
    if (!name || picked.length < 2) return;
    setItems(current => current.map(item => picked.includes(item.id)
      ? { ...item, groupId: id, groupName: name } : item));
    setGrouping(false);
    setFolder(id);
    setQuery("");
    selectItem(picked[0]);
    setNotice("Đã gom yêu cầu. Nhấn Lưu để giữ nhóm hoặc Xuất nhóm để tạo gói.");
  }
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = grouping ? items.filter(item => !item.groupId) :
      folder ? items.filter(item => item.groupId === folder) : items;
    return needle.length === 0 ? list : list.filter(item =>
      [item.title, item.menuCaption, item.sysId].some(value => value.toLowerCase().includes(needle)));
  }, [items, query, grouping, folder]);

  function update(changes: Partial<AdvanceNoteItem>) {
    setItems(current => current.map(item => item.id === selectedId
      ? { ...item, ...changes, updatedAt: new Date().toISOString() } : item));
  }

  function add() {
    const item: AdvanceNoteItem = {
      id: crypto.randomUUID(), title: "Yêu cầu mới", status: "Mới", details: "",
      menuId: "", menuCaption: "", sysId: "", link: "", sourceFiles: [],
      updatedAt: new Date().toISOString(),
    };
    setFolder("");
    setQuery("");
    setItems(current => [item, ...current]);
    setSelectedId(item.id);
    setPendingFiles([]);
  }

  function remove(item: AdvanceNoteItem) {
    const remaining = items.filter(entry => entry.id !== item.id);
    setItems(remaining);
    const next = remaining.find(entry => !folder || entry.groupId === folder);
    if (!next) setFolder("");
    selectItem(next?.id ?? remaining[0]?.id ?? "");
    setPicked(ids => ids.filter(id => id !== item.id));
    setPendingFiles([]);
    setItemToDelete(undefined);
  }

  async function save(): Promise<AdvanceNoteDocument | undefined> {
    if (loading) return;
    const pending = pendingSave.current;
    if (pending) {
      try {
        const document = await pending.promise;
        if (pending.serialized === serialized) return document;
      } catch {
        if (pending.serialized === serialized) return;
      }
      return save();
    }
    setNotice("");
    setSaving(true);
    setError("");
    try {
      const promise = request<AdvanceNoteDocument>("advanceNote.save", { projectId, items: snapshot });
      pendingSave.current = { serialized, promise };
      const document = await promise;
      setSaved(serialized);
      setNotice(`Đã lưu ${document.items.length} yêu cầu Generate Update`);
      return document;
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      pendingSave.current = null;
      setSaving(false);
    }
  }

  async function generateUpdate(group = false) {
    if (!selected || generating || (!group && sourceIncomplete)) return;
    setGenerating(true);
    setGenerated(undefined);
    setError("");
    try {
      const document = await save();
      if (!document) return;
      const current = document.items.find(item => item.id === selected.id);
      if (!current) return;
      const result = await request<UpdateResult>("advanceNote.generateUpdate", {
        projectId, root, item: current, group,
        appTargetId: databaseTargets.App ?? "",
        sysTargetId: databaseTargets.Sys ?? "",
      });
      setNotice(`Đã tạo gói update · ${result.fileCount} file source · ${result.scriptFiles.length} script SQL`);
      setGenerated({ projectId, itemId: selected.id, result });
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  useEffect(() => {
    if (!activeMenu || !selected) return;
    update({ menuId: activeMenu.id, menuCaption: activeMenu.caption, menuKind: activeMenu.menuKind,
      sysId: activeMenu.sysId, link: activeMenu.link });
    setSourceQuery("");
    setAppliedSourceQuery("");
    setPendingFiles([]);
  }, [activeMenu?.sequence]);

  const sourceMatches = !!selected && !!source &&
    ((selected.menuKind ?? "web") === (source.kind ?? "web")) &&
    ((selected.sysId && selected.sysId.toLowerCase() === source.sysId?.toLowerCase()) ||
      (selected.link && selected.link.toLowerCase() === source.link.toLowerCase()));
  const hasMenu = !!(selected?.link || selected?.sysId);
  const sourceIncomplete = hasMenu && (!sourceMatches || source?.state !== "ready");
  const sourceFiles = sourceMatches ? source!.files : [];
  const report = sourceMatches && !/^[DV]$/i.test(source!.menuType?.trim() ?? "");
  useEffect(() => {
    if (active && report && source?.state === "primary") onFindMore?.();
  }, [active, report, source?.state, source?.link, selectedId]);
  const sourceStores = report ? source!.stores : [];
  const sourceNeedle = key(appliedSourceQuery.trim());
  const visibleFiles = useMemo(() => {
    const candidates = sourceNeedle ? projectFiles : sourceFiles;
    return candidates.filter(isAllowedSource).filter(path => !sourceNeedle || key(path).includes(sourceNeedle));
  }, [projectFiles, sourceFiles, sourceNeedle]);
  const visibleKeys = useMemo(() => new Set(visibleFiles.map(key)), [visibleFiles]);
  const visibleSelected = pendingFiles.filter(path => visibleKeys.has(key(path))).length;
  const allVisibleSelected = visibleKeys.size > 0 && visibleSelected === visibleKeys.size;

  function addPendingFiles() {
    if (!selected || pendingFiles.length === 0) return;
    const existing = new Set(selected.sourceFiles.map(path => key(path.trim())));
    const added = pendingFiles.filter(path => !existing.has(key(path)));
    const lines = [...selected.sourceFiles];
    if (lines.at(-1) === "") lines.pop();
    update({ sourceFiles: [...lines, ...added] });
    setPendingFiles([]);
  }

  const sql = selected?.sql?.[database] ?? emptySql();
  function updateSql(changes: Partial<AdvanceNoteSql>) {
    update({ sql: { ...selected?.sql, [database]: { ...sql, ...changes } } });
  }
  function addProcedure(value: string) {
    if (!value) return;
    const lines = sql.objects.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.some(line => line.toLowerCase() === value.toLowerCase())) {
      onStatus(`Store ${value} đã có trong SQL Object ${database}.`);
      return;
    }
    updateSql({ objects: [...lines, value].join("\n") });
    onStatus(`Đã thêm store ${value} vào SQL Object ${database}.`);
  }

  return <section className="advance-note" aria-label="Generate Update"
    onKeyDown={event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
    }}>
    <WorkbenchNotice error={error} status={notice} onClose={() => { setError(""); setNotice(""); }} />
    {itemToDelete && <ConfirmDialog title="Xóa yêu cầu?"
      message={`Xóa yêu cầu “${itemToDelete.title}”?`} confirmLabel="Xóa" danger
      onConfirm={() => remove(itemToDelete)} onClose={() => setItemToDelete(undefined)} />}
    <aside className="advance-note-list advance-note-request-pane">
      <div className="advance-note-list-header">
        <div><strong>Yêu cầu</strong><small title={projectName}>{projectName}</small></div>
        <Button disabled={loading || grouping} onClick={add}><Plus size={14} />Thêm</Button>
      </div>
      {grouping ? <>
        <input autoFocus aria-label="Tên thư mục update" placeholder="Tên thư mục update" maxLength={48}
          value={groupName} onChange={event => setGroupName(event.target.value)} />
        <div className="advance-note-actions">
          <Button disabled={!groupName.trim() || picked.length < 2} onClick={finishGroup}>Gom YC ({picked.length})</Button>
          <Button onClick={() => setGrouping(false)}>Hủy</Button>
        </div>
        <small>Chọn ít nhất hai yêu cầu chưa gom.</small>
      </> : <Button disabled={loading || generating} onClick={() => {
        setPicked([]); setGroupName(""); setGrouping(true); setQuery("");
      }}><FolderOpen size={14} />Gom update</Button>}
      <input type="search" aria-label="Tìm yêu cầu" placeholder="Tìm tiêu đề hoặc chức năng…"
        value={query} onChange={event => setQuery(event.target.value)} />
      {!grouping && folders.size > 0 && <>
        <div className="advance-note-items update-folders" aria-label="Thư mục update">
          {Array.from(folders, ([id, name]) => <button key={id} type="button" title={name}
            aria-pressed={folder === id} onClick={() => showFolder(folder === id ? "" : id)}>
            <FolderOpen size={15} /><span className="advance-note-item-title">{name}</span>
            <small>{items.filter(item => item.groupId === id).length}</small>
          </button>)}
        </div>
        <div className="advance-note-actions">
          <button type="button" onClick={() => showFolder("")}>Tất cả YC</button>
          {folder && <button type="button" disabled={generating} onClick={() => {
            setItems(current => current.map(item => item.groupId === folder
              ? { ...item, groupId: undefined, groupName: undefined } : item));
            setFolder("");
          }}>Tách nhóm</button>}
        </div>
        {folder && <Button disabled={generating || saving} onClick={() => void generateUpdate(true)}>
          <PackageOpen size={14} />Xuất nhóm ({members.length} YC)
        </Button>}
      </>}
      <div className="advance-note-items">
        {loading ? <div className="advance-note-empty">Đang tải yêu cầu…</div> :
          filtered.length === 0 ? <div className="advance-note-empty">{items.length ? "Không tìm thấy yêu cầu." : "Chưa có yêu cầu. Nhấn Thêm để bắt đầu."}</div> :
            filtered.map(item => grouping ? <label className="update-pick" key={item.id}>
              <input type="checkbox" checked={picked.includes(item.id)} onChange={event => {
                const checked = event.target.checked;
                setPicked(ids => checked ? [...ids, item.id] : ids.filter(id => id !== item.id));
              }} />
              <span className="advance-note-item-title">{item.title}</span>
            </label> : <button key={item.id} type="button" aria-current={item.id === selectedId ? "page" : undefined}
              onClick={() => selectItem(item.id)}>
              <span className="advance-note-item-title">{item.title}</span>
              <span className="advance-note-item-meta">
                <span>{item.menuCaption || "Chưa liên kết chức năng"}</span>
                <span>{item.sourceFiles.filter(path => path.trim()).length} file</span>
              </span>
            </button>)}
      </div>
    </aside>

    <div className="advance-note-detail">
      {!selected ? <div className="advance-note-welcome"><FileText size={28} /><p>Chọn một yêu cầu hoặc tạo yêu cầu mới.</p></div> : <>
        <div className="advance-note-toolbar">
          <div className="advance-note-heading">
            {editingTitle ? <input autoFocus aria-label="Tiêu đề yêu cầu" value={selected.title}
              onFocus={event => event.currentTarget.select()}
              onChange={event => update({ title: event.target.value })}
              onBlur={() => { setEditingTitle(false); void save(); }}
            /> : <>
              <h2 title={selected.title}>{selected.title || "Yêu cầu chưa đặt tên"}</h2>
              <IconButton label="Sửa tiêu đề" onClick={() => setEditingTitle(true)}><Pencil size={14} /></IconButton>
            </>}
          </div>
          <div className="advance-note-actions">
            <Button variant="destructive" onClick={() => setItemToDelete(selected)}><Trash2 size={14} />Xóa</Button>
            <Button disabled={generating || sourceIncomplete} onClick={() => void generateUpdate()}>
              <PackageOpen size={14} />{generating ? "Đang tạo…" : "Generate Update"}
            </Button>
            <Button variant="primary" aria-busy={saving} onClick={() => void save()}><Save size={14} />Lưu</Button>
          </div>
        </div>
        {generated?.projectId === projectId && generated.itemId === selected.id &&
          <section className="advance-note-output" aria-label="Kết quả Generate Update">
            <input aria-label="Đường dẫn gói update" readOnly value={generated.result.outputPath}
              onFocus={event => event.currentTarget.select()} />
            <IconButton label="Sao chép đường dẫn" onClick={() => onCopy(generated.result.outputPath)}><Copy size={14} /></IconButton>
            <IconButton label="Mở thư mục" onClick={() => onReveal(generated.result.outputPath)}><FolderOpen size={14} /></IconButton>
          </section>}
        <label className="advance-note-file-path"><span>File Path</span>
          <textarea value={selected.sourceFiles.join("\n")} onChange={event =>
            update({ sourceFiles: event.target.value.split("\n") })} />
        </label>
        <section className="advance-note-sql">
          <div className="advance-note-db-tabs" role="tablist" aria-label="SQL Database">
            {["App", "Sys"].map(value => <button key={value} type="button" role="tab"
              aria-selected={database === value} onClick={() => setDatabase(value)}>{value}</button>)}
          </div>
          <div className="advance-note-sql-pair">
            <label><span>SQL Object</span><textarea value={sql.objects}
              placeholder={"dbo.TenBang\ndbo.TenStore\ndbo.TenFunction"}
              title="Mỗi dòng một table, store hoặc function. Generate Update sẽ sinh DROP và CREATE."
              onChange={event => updateSql({ objects: event.target.value })} /></label>
            <label><span>SQL Data</span><textarea value={sql.data}
              placeholder="zhrdmloaivp: 1=1"
              title="Mỗi dòng theo dạng tên bảng: điều kiện WHERE. Có thể lưu nhanh từ Cấu trúc và dữ liệu bằng Ctrl+D."
              onChange={event => updateSql({ data: event.target.value })} /></label>
          </div>
          <label className="advance-note-top-script"><span>SQL Top Script</span><textarea value={sql.topScript}
            onChange={event => updateSql({ topScript: event.target.value })} /></label>
        </section>
      </>}
    </div>

    <section className="advance-note-source" aria-label="Source ERP">
        <div className="advance-note-source-header">
          <div><strong>Source ERP</strong><small>{selected?.menuCaption || "Nhấn đúp menu ERP để nạp cây file"}</small></div>
          {selected && hasMenu && !sourceMatches && <Button variant="ghost" onClick={() => onLoadMenu({
            id: selected.menuId, caption: selected.menuCaption, sysId: selected.sysId, link: selected.link,
            menuKind: selected.menuKind,
          })}>Tải cây</Button>}
          <label className="advance-note-select-all" title="Chọn tất cả file trong cây hiện tại">
            <input type="checkbox" aria-label="Chọn tất cả file trong cây hiện tại"
              disabled={!selected || !visibleKeys.size} checked={allVisibleSelected}
              ref={input => { if (input) input.indeterminate = visibleSelected > 0 && !allVisibleSelected; }}
              onChange={() => setPendingFiles(current => {
                const outside = current.filter(path => !visibleKeys.has(key(path)));
                return allVisibleSelected ? outside : [...outside, ...new Map(visibleFiles.map(path => [key(path), path])).values()];
              })} />
          </label>
        </div>
        <form className="advance-note-source-search" onSubmit={event => {
          event.preventDefault();
          setAppliedSourceQuery(sourceQuery);
        }}>
          <input type="search" aria-label="Tìm file source" placeholder="Tìm file hoặc thư mục trong dự án…"
            value={sourceQuery} onChange={event => setSourceQuery(event.target.value)} />
          <Button type="submit">Tìm</Button>
        </form>
        <div className="advance-note-source-tree">
          {sourceMatches && sourceIncomplete && <p className="tree-message" role="status">{source?.state === "primary-loading"
            ? "Đang tải source chính…" : source?.state === "loading" ? "Đang tìm thêm source…"
              : "Bấm Tìm thêm để dò đủ source trước khi tạo gói."}</p>}
          {sourceStores.length > 0 && <section className="advance-note-source-stores" aria-label="Store đang dùng">
            <header><Database size={15} /><strong>Store đang dùng ({sourceStores.length})</strong></header>
            {sourceStores.map(store => <button key={store} type="button" onClick={() => addProcedure(store)}
              title={`Thêm ${store} vào SQL Object ${database}`}>
              <Plus size={13} /><span>{store}</span><small>{database}</small>
            </button>)}
          </section>}
          <ControllerExplorer root={root} files={visibleFiles} activePath={null}
            pinnedFile={sourceMatches ? source?.primaryFile : undefined}
            emptyMessage={sourceNeedle ? "Không tìm thấy file phù hợp." : "Nhấn đúp một menu ERP để hiện cây source."}
            selectedFiles={pendingFiles} onToggleFile={(path, checked) => setPendingFiles(current => checked
              ? [...current.filter(file => key(file) !== key(path)), path]
              : current.filter(file => key(file) !== key(path)))}
            onCopy={onCopy} onReveal={onReveal} />
        </div>
        <div className="advance-note-source-actions">
          <span>{pendingFiles.length ? `${pendingFiles.length} file đã chọn` : "Chọn file trong cây để thêm"}</span>
          <Button variant="primary" disabled={!selected || pendingFiles.length === 0} onClick={addPendingFiles}>
            <Plus size={14} />Thêm vào File Path
          </Button>
          {sourceMatches && onFindMore && <Button disabled={source?.state === "loading" || source?.state === "primary-loading"}
            onClick={onFindMore}>{source?.state === "loading" ? "Đang tìm thêm…" : "Tìm thêm"}</Button>}
        </div>
    </section>
  </section>;
}
