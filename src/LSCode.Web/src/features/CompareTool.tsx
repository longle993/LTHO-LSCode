import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FolderOpen, GitCompareArrows, Pencil } from "lucide-react";
import { operation, request, type DocumentInfo } from "../bridge";
import { applyEditorTheme, monaco } from "../editor";
import { language } from "../fileLabels";
import { Button, DataGrid, IconButton } from "../ui";
import { useTask } from "./useTask";

type TextSource = { text: string; name?: string; path?: string | null };
type CompareProps = {
  initial: TextSource;
  theme: string;
  fontSize?: number;
  onOpen: (path: string) => void;
};
const sides = ["left", "right"] as const;
type Side = typeof sides[number];
const labels = { left: "Bên trái", right: "Bên phải" };

export function CompareTool({ initial, theme, fontSize, onOpen }: CompareProps) {
  const [mode, setMode] = useState<"text" | "folder">("text");
  return (
    <div className="compare-workspace">
      <div className="compare-modes" role="group" aria-label="Đối tượng so sánh">
        <Button variant={mode === "text" ? "secondary" : "ghost"} aria-pressed={mode === "text"} onClick={() => setMode("text")}>Văn bản</Button>
        <Button variant={mode === "folder" ? "secondary" : "ghost"} aria-pressed={mode === "folder"} onClick={() => setMode("folder")}>Thư mục</Button>
      </div>
      <div className="compare-mode" hidden={mode !== "text"}>
        <TextCompare initial={initial} theme={theme} fontSize={fontSize} />
      </div>
      <div className="compare-mode" hidden={mode !== "folder"}>
        <FolderCompare onOpen={onOpen} />
      </div>
    </div>
  );
}

async function openTextFile(path?: string) {
  const file = await request<DocumentInfo | null>("document.open", path ? { path } : undefined);
  if (file) await request("document.close", { id: file.id });
  return file;
}

function TextCompare({ initial, theme, fontSize }: Omit<CompareProps, "onOpen">) {
  const [paths, setPaths] = useState({ left: initial.path ?? "", right: "" });
  const loadedPaths = useRef(paths);
  const [showDiff, setShowDiff] = useState(false);
  const [summary, setSummary] = useState<{ changed: number; added: number; removed: number }>();
  const task = useTask();
  const models = useRef<Record<Side, monaco.editor.ITextModel>>();
  const leftHost = useRef<HTMLDivElement>(null);
  const rightHost = useRef<HTMLDivElement>(null);
  const diffHost = useRef<HTMLDivElement>(null);
  const diff = useRef<monaco.editor.IStandaloneDiffEditor>();
  const inputs = useRef<monaco.editor.IStandaloneCodeEditor[]>([]);

  useEffect(() => {
    const left = monaco.editor.createModel(initial.text, language(initial.name ?? ""));
    const right = monaco.editor.createModel("");
    models.current = { left, right };
    return () => {
      models.current = undefined;
      diff.current?.setModel(null);
      for (const editor of inputs.current) editor.setModel(null);
      left.dispose();
      right.dispose();
    };
  }, [initial]);
  useEffect(() => applyEditorTheme(theme), [theme]);
  useEffect(() => {
    const model = models.current!;
    const options: monaco.editor.IStandaloneEditorConstructionOptions = {
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontFamily: "Cascadia Code, Consolas, monospace",
      fontSize,
      occurrencesHighlight: "off",
      fixedOverflowWidgets: true,
    };
    if (!showDiff) {
      inputs.current = [leftHost.current!, rightHost.current!].map((host, index) => {
        const side = sides[index];
        return monaco.editor.create(host, { ...options, model: model[side], ariaLabel: labels[side] + " · Nội dung" });
      });
      return () => {
        for (const editor of inputs.current) editor.dispose();
        inputs.current = [];
      };
    }

    const view = monaco.editor.createDiffEditor(diffHost.current!, {
      ...options,
      renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: false,
      enableSplitViewResizing: false,
      originalAriaLabel: "Bên trái · Kết quả",
      modifiedAriaLabel: "Bên phải · Kết quả",
      readOnly: true,
      ignoreTrimWhitespace: false,
    });
    diff.current = view;
    const update = view.onDidUpdateDiff(() => {
      const changes = view.getLineChanges();
      if (!changes) return;
      // Monaco represents an empty document with one placeholder line.
      const hasLeft = model.left.getValueLength() > 0;
      const hasRight = model.right.getValueLength() > 0;
      let changed = 0;
      let added = 0;
      let removed = 0;
      for (const entry of changes) {
        const left = hasLeft && entry.originalEndLineNumber ? entry.originalEndLineNumber - entry.originalStartLineNumber + 1 : 0;
        const right = hasRight && entry.modifiedEndLineNumber ? entry.modifiedEndLineNumber - entry.modifiedStartLineNumber + 1 : 0;
        const paired = Math.min(left, right);
        changed += paired;
        added += right - paired;
        removed += left - paired;
      }
      setSummary({ changed, added, removed });
    });
    view.setModel({ original: model.left, modified: model.right });
    return () => {
      update.dispose();
      view.dispose();
      diff.current = undefined;
    };
  }, [showDiff, fontSize]);
  useEffect(() => {
    for (const editor of inputs.current) editor.updateOptions({ readOnly: task.busy });
  }, [task.busy, showDiff, fontSize]);

  function setPath(side: Side, path: string) {
    setPaths(current => ({ ...current, [side]: path }));
  }
  function useFile(side: Side, file: DocumentInfo) {
    const model = models.current?.[side];
    if (!model) return;
    model.setValue(file.text);
    monaco.editor.setModelLanguage(model, language(file.name));
    const path = file.path ?? "";
    loadedPaths.current = { ...loadedPaths.current, [side]: path };
    setPath(side, path);
  }
  function loadFile(side: Side, path?: string) {
    if (task.busy || showDiff) return;
    void task.run(async () => {
      const file = await openTextFile(path);
      if (file) useFile(side, file);
    });
  }
  function compare() {
    if (task.busy || showDiff) return;
    void task.run(async () => {
      const files = await Promise.all(sides.map(side => {
        const path = paths[side].trim();
        return path && path !== loadedPaths.current[side] ? openTextFile(path) : null;
      }));
      if (!models.current) return;
      for (const [index, side] of sides.entries()) {
        const file = files[index];
        if (file) useFile(side, file);
        else if (!paths[side].trim()) loadedPaths.current = { ...loadedPaths.current, [side]: "" };
      }
      setSummary(undefined);
      setShowDiff(true);
    });
  }
  const differenceCount = summary ? summary.changed + summary.added + summary.removed : undefined;
  return (
    <div className="compare-text" onKeyDown={event => {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        if (!event.repeat) compare();
      }
    }}>
      <div className="compare-sources">
        {sides.map(side => (
          <div className="compare-source" key={side}>
            <label htmlFor={"compare-path-" + side}>{labels[side]}</label>
            <div className="compare-path">
              <input id={"compare-path-" + side} aria-label={"Đường dẫn tệp " + labels[side].toLowerCase()}
                title={paths[side] || undefined} placeholder="Đường dẫn tệp (tùy chọn)"
                value={paths[side]} readOnly={showDiff || task.busy}
                onChange={event => setPath(side, event.target.value)}
                onKeyDown={event => {
                  const path = paths[side].trim();
                  if (event.key === "Enter" && path) loadFile(side, path);
                }} />
              <IconButton label={"Chọn tệp " + labels[side].toLowerCase()} disabled={showDiff || task.busy}
                onClick={() => loadFile(side)}><FolderOpen size={16} aria-hidden="true" /></IconButton>
            </div>
          </div>
        ))}
      </div>
      <div className="compare-editors">
        {showDiff ? <div ref={diffHost} className="compare-editor compare-diff" /> : (
          <>
            <div ref={leftHost} className="compare-editor" />
            <div ref={rightHost} className="compare-editor" />
          </>
        )}
      </div>
      <div className="compare-footer">
        {task.error && <p className="form-error" role="alert">{task.error}</p>}
        <div className="compare-summary" role="status">
          {task.busy ? "Đang đọc nội dung…" : showDiff && (
            summary ? differenceCount === 0 ? "0 dòng khác biệt · Hai nội dung giống nhau" : (
              <>
                <strong>{differenceCount} dòng khác biệt</strong>
                <span>~ {summary.changed} sửa</span>
                <span className="compare-added">+ {summary.added} thêm</span>
                <span className="compare-removed">− {summary.removed} xóa</span>
              </>
            ) : "Đang so sánh…"
          )}
        </div>
        {showDiff && differenceCount !== undefined && differenceCount > 0 && (
          <div className="compare-navigation">
            <IconButton label="Khác biệt trước" onClick={() => diff.current?.goToDiff("previous")}>
              <ArrowUp size={15} aria-hidden="true" />
            </IconButton>
            <IconButton label="Khác biệt tiếp theo" onClick={() => diff.current?.goToDiff("next")}>
              <ArrowDown size={15} aria-hidden="true" />
            </IconButton>
          </div>
        )}
        <Button variant={showDiff ? "secondary" : "primary"} aria-keyshortcuts={showDiff ? undefined : "Control+E"}
          title={showDiff ? undefined : "So sánh (Ctrl+E)"} disabled={task.busy}
          onClick={showDiff ? () => setShowDiff(false) : compare}>
          {showDiff ? <Pencil size={15} aria-hidden="true" /> : <GitCompareArrows size={16} aria-hidden="true" />}
          {showDiff ? "Sửa nội dung" : "So sánh"}
        </Button>
      </div>
    </div>
  );
}

type FolderRow = { relativePath: string; status: string; leftPath: string; rightPath: string; detail: string };

function FolderCompare({ onOpen }: Pick<CompareProps, "onOpen">) {
  const [paths, setPaths] = useState({ left: "", right: "" });
  const [rows, setRows] = useState<FolderRow[]>();
  const task = useTask();
  const pending = useRef<{ cancel: () => Promise<unknown> }>();
  useEffect(() => () => {
    void pending.current?.cancel().catch(() => {});
  }, []);

  function setPath(side: Side, path: string) {
    setPaths(current => ({ ...current, [side]: path }));
    setRows(undefined);
  }
  function compare() {
    void task.run(async () => {
      const op = operation<FolderRow[]>("diff.folder", paths);
      pending.current = op;
      try { setRows(await op.promise); }
      finally { pending.current = undefined; }
    });
  }

  return (
    <div className="compare-folder">
      <div className="compare-sources">
        {sides.map(side => (
          <div className="compare-source" key={side}>
            <label htmlFor={"compare-folder-" + side}>{labels[side]}</label>
            <div className="compare-path">
              <input id={"compare-folder-" + side} value={paths[side]} disabled={task.busy}
                onChange={event => setPath(side, event.target.value)} />
              <IconButton label={"Chọn thư mục " + labels[side].toLowerCase()} disabled={task.busy}
                onClick={() => void task.run(async () => {
                  const path = await request<string | null>("workspace.folder");
                  if (path) setPath(side, path);
                })}><FolderOpen size={16} aria-hidden="true" /></IconButton>
            </div>
          </div>
        ))}
      </div>
      <div className="tool-toolbar">
        <Button variant="primary" disabled={task.busy || !paths.left.trim() || !paths.right.trim()} onClick={compare}>So sánh</Button>
        {task.busy && pending.current && <Button onClick={() => void pending.current?.cancel().catch(() => {})}>Dừng</Button>}
        {task.error && <p className="form-error" role="alert">{task.error}</p>}
      </div>
      {rows && (rows.length === 0 ? <p role="status">Không có tệp để hiển thị.</p> : (
        <DataGrid table={{
          columns: ["File", "Trạng thái", "Bên trái", "Bên phải", "Chi tiết"],
          rows: rows.map(row => [row.relativePath, row.status, row.leftPath, row.rightPath, row.detail]),
        }} onRow={row => { if (row[2]) onOpen(row[2]); }} />
      ))}
    </div>
  );
}
