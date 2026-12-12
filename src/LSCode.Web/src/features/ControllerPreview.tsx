import { useEffect, useId, useState } from "react";
import { Copy, Download, Eye, FileOutput, Lock, Pencil, Plus, Printer, Save, Search, Trash2, Upload } from "lucide-react";
import { request } from "../bridge";
import { Modal, Select } from "../ui";
import { xmlIncludeBuffers } from "../editorLoader";

type Column = { name: string; label: string; width: number; numeric?: boolean };
type DirControl = { kind: "text" | "boolean" | "date" | "number" | "multiline" | "select" | "lookup";
  required: boolean; readOnly: boolean; rows: number; option?: string | null };
type DirCell = { name: string; label: string; isLabel: boolean; column: number; span: number;
  description?: string | null; detail?: { controller: string; columns: Column[]; error?: string | null } | null;
  control?: DirControl | null; fullWidth?: boolean; isBreak?: boolean; isColumnCaption?: boolean };
type DirTracks = { widths: number[]; anchor: number };
type DirRows = { widths: number[]; rows: DirCell[][]; rowTracks?: DirTracks[] };
type DirLayout = DirRows & { categories?: (DirRows & { label: string })[]; bottom?: DirRows | null };
type Preview = {
  kind: "grid" | "dir";
  title: string;
  subtitle: string;
  toolbar: (string | null)[];
  toolbarCommands?: string[];
  views: { name: string; columns: Column[]; layout: DirLayout | null }[];
};
const toolbarIcons = { new: Plus, edit: Pencil, delete: Trash2, search: Search, view: Eye, copy: Copy, clone: Copy,
  importdata: Upload, download: Download, export: FileOutput, freeze: Lock, print: Printer, save: Save };

function PreviewTable({ columns, label }: { columns: Column[]; label: string }) {
  return <table aria-label={label} style={{ width: columns.reduce((sum, column) => sum + column.width, 30) }}>
    <colgroup><col style={{ width: 30 }} />{columns.map((column) => <col key={column.name} style={{ width: column.width }} />)}</colgroup>
    <thead><tr><th aria-label="Số thứ tự" scope="col" />{columns.map((column) => <th key={column.name} scope="col"
      title={column.label + " · " + column.width + " px"}>{column.label}</th>)}</tr></thead>
    <tbody>
      {[1, 2, 3, 4].map((row) => <tr key={row} aria-hidden="true">
        <td className="grid-preview-number">{row}</td>
        {columns.map((column) => <td key={column.name} className={column.numeric ? "grid-preview-number" : undefined} />)}
      </tr>)}
    </tbody>
  </table>;
}

function PreviewDirControl({ cell }: { cell: DirCell }) {
  const control = cell.control;
  const kind = control?.kind ?? "text";
  const input = { "aria-label": cell.label, "aria-required": control?.required };
  return <div className={"dir-preview-control" + (control?.readOnly ? " dir-preview-control-muted" : "")}
    data-kind={kind} title={cell.name}>
    {kind === "boolean" ? <input type="checkbox" disabled {...input} /> :
      kind === "multiline" ? <textarea rows={control?.rows} readOnly {...input} /> :
      kind === "select" ? <select disabled {...input}><option>{control?.option}</option></select> :
      <input type={kind === "number" || kind === "date" ? kind : "text"} readOnly
        value={kind === "number" ? "0" : ""} {...input} />}
    {kind === "lookup" && <Search size={12} className="dir-preview-control-icon" aria-hidden="true" />}
    {control?.required && <span className="dir-preview-required" aria-hidden="true">*</span>}
  </div>;
}

function PreviewDirRows({ widths, rows, rowTracks }: DirRows) {
  return rows.map((row, index) => {
    if (row.length === 1 && row[0].isBreak) return <hr className="erp-preview-break" key={index} />;
    const geometry = rowTracks?.[index] ?? { widths, anchor: -1 };
    const full = row.length === 1 && row[0].fullWidth;
    const gridTemplateColumns = full ? "minmax(0, 1fr)" : geometry.widths
      .map((width, column) => column === geometry.anchor ? "minmax(40px, 1fr)" : width + "px").join(" ");
    const minWidth = full ? 0 : geometry.widths.reduce((sum, width, column) => sum + (column === geometry.anchor ? 40 : width), 0);
    const captionsOnly = row.length > 0 && row.every(cell => cell.isColumnCaption);
    return <div key={index} className={"dir-preview-row" + (full ? " dir-preview-row-full" : "") +
      (captionsOnly ? " dir-preview-caption-row" : "")}
      style={{ gridTemplateColumns, minWidth }}>
      {row.map((cell) => <div key={cell.column} className={cell.isLabel ? "dir-preview-label" : "dir-preview-field"}
        style={{ gridColumn: full ? "1" : cell.column + " / span " + cell.span }} title={cell.description ?? cell.label}>
        {cell.isBreak ? <hr className="erp-preview-break" /> :
          cell.description != null ? <span className={cell.isColumnCaption ? "dir-preview-column-caption" : "dir-preview-description"}>{cell.description}</span> :
          cell.isLabel ? cell.label : cell.detail ? <div className="dir-preview-detail">
            <strong>{cell.label}</strong>
            {cell.detail.columns.length ? <div className="grid-preview-scroll" tabIndex={0}
              role="region" aria-label={cell.label}><PreviewTable columns={cell.detail.columns} label={cell.label} /></div> :
              <p className="grid-preview-empty">{cell.detail.error || "Grid chưa có cột hiển thị."}</p>}
          </div> : <PreviewDirControl cell={cell} />}
      </div>)}
    </div>;
  });
}

function PreviewDirLayout({ layout }: { layout: DirLayout }) {
  const [selected, setSelected] = useState(0);
  const id = useId();
  const categories = layout.categories ?? [];
  const active = categories[selected];
  return <>
    {layout.rows.length > 0 && <div className="grid-preview-scroll" tabIndex={0} role="region" aria-label="Bố cục ô Dir">
      <div className="dir-preview-layout">
        <PreviewDirRows widths={layout.widths} rows={layout.rows} rowTracks={layout.rowTracks} />
      </div>
    </div>}
    {categories.length > 0 && <div className="dir-preview-tabs" role="tablist" aria-label="Nhóm Dir">
      {categories.map((tab, index) => <button type="button" role="tab" key={index} id={id + "-tab-" + index}
        aria-controls={id + "-panel"} aria-selected={index === selected} tabIndex={index === selected ? 0 : -1}
        onClick={() => setSelected(index)}
        onKeyDown={(event) => {
          const next = { ArrowLeft: (index + categories.length - 1) % categories.length,
            ArrowRight: (index + 1) % categories.length, Home: 0, End: categories.length - 1 }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          setSelected(next);
          event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
        }}>{tab.label}</button>)}
    </div>}
    {active && <div className="grid-preview-scroll" tabIndex={0} id={id + "-panel"}
      role="tabpanel" aria-labelledby={id + "-tab-" + selected}>
      <div className="dir-preview-layout" key={selected}>
        {active.rows.length > 0 ? <PreviewDirRows widths={active.widths} rows={active.rows} rowTracks={active.rowTracks} /> :
          <p className="grid-preview-empty">Nhóm này chưa khai báo dòng hoặc trường để xem trước.</p>}
      </div>
    </div>}
  {layout.bottom && <div className="grid-preview-scroll dir-preview-bottom" tabIndex={0} role="region" aria-label="Phần dưới cùng của Dir">
      <div className="dir-preview-layout"><PreviewDirRows {...layout.bottom} /></div>
    </div>}
  </>;
}

export function ControllerPreview({ text, path, onClose }: { text: string; path: string | null; onClose: () => void }) {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  useEffect(() => {
    let current = true;
    void request<Preview>("xml.controllerPreview", { text, path, buffers: xmlIncludeBuffers() }).then((result) => {
      if (!current) return;
      const preferred = result.views.findIndex((view) => view.name.toLowerCase() === result.kind);
      setSelected(String(Math.max(0, preferred)));
      setPreview(result);
    }).catch((failure: Error) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [text, path]);
  const view = preview?.views[Number(selected)];
  const columns = view?.columns ?? [];
  const layout = view?.layout;
  return (
    <Modal title={preview ? "Xem trước " + (preview.kind === "dir" ? "Dir" : "Grid") : "Xem trước Grid / Dir"} onClose={onClose} wide>
      <div className="tool-body">
        {error ? <p className="form-error" role="alert">{error}</p> : !preview ?
          <p className="muted" role="status">Đang đọc XML…</p> : <>
            {preview.views.length > 1 && <Select label="View" value={selected}
              options={preview.views.map((view, index) => ({ label: view.name, value: String(index) }))}
              onChange={setSelected} />}
            <div className="grid-preview">
              {(preview.title || preview.subtitle) && <header className="grid-preview-heading">
                {preview.title && <h3>{preview.title}</h3>}
                {preview.subtitle && <p>{preview.subtitle}</p>}
              </header>}
              {preview.toolbar.length > 0 && <div className="grid-preview-toolbar" aria-label="Thanh công cụ">
                {preview.toolbar.map((label, index) => {
                  const command = preview.toolbarCommands?.[index]?.toLowerCase();
                  if (command === "break") return <hr className="erp-preview-break" key={index} />;
                  if (command === "separate") return <span key={index} aria-hidden="true">|</span>;
                  if (label === null) return <span className="grid-preview-separator" key={index} aria-hidden="true" />;
                  const Icon = command ? toolbarIcons[command as keyof typeof toolbarIcons] : undefined;
                  const iconOnly = command === "importdata" || command === "download" || command === "export" || command === "freeze";
                  return <span className="erp-preview-toolbar-item" key={index} title={label}
                    aria-label={iconOnly ? label : undefined}>
                    {Icon && <Icon size={15} aria-hidden="true" />}{!iconOnly && label}
                  </span>;
                })}
              </div>}
              {layout ? <PreviewDirLayout key={selected} layout={layout} /> : columns.length ? <div className="grid-preview-scroll" tabIndex={0} role="region" aria-label="Bố cục cột Grid">
                <PreviewTable columns={columns} label={preview.title || "Bố cục Grid"} />
              </div> : <p className="grid-preview-empty">View chưa có cột hiển thị.</p>}
            </div>
          </>}
      </div>
    </Modal>
  );
}
