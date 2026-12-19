import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ArrowLeft, Download, Upload } from "lucide-react";
import type { Table } from "../bridge";
import { request, writeClipboard } from "../bridge";
import { Button, DataGrid, IconButton, Modal, Select } from "../ui";

const emptyTable: Table = { columns: [], rows: [] };
const rosterKey = "lscode.qlyc.roster";
type Employee = { department: string; code: string; name: string };
const employeeKey = (code: string) => code.trim().toUpperCase();
function displayNumber(value: string) {
  const whole = value.split(".", 1)[0];
  return whole === "-0" ? "0" : whole;
}
const periods = [...Array.from({ length: 12 }, (_, index) => ({
  label: `T${index + 1}`, requests: `T${index + 1}`, quantity: `SL T${index + 1}`,
})), { label: "Tổng", requests: "Tổng YC", quantity: "Tổng SL" },
{ label: "TB", requests: "TB YC", quantity: "TB SL" }];

function subtotal(values: string[], decimals: number) {
  // The SQL bridge returns invariant decimal strings. Sum exact scaled units to preserve their precision.
  const total = values.reduce((sum, value) => {
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
    if (!match) return sum;
    const [, sign, whole, fraction = ""] = match;
    return sum + BigInt(sign + whole + fraction.padEnd(decimals, "0").slice(0, decimals));
  }, 0n);
  if (!decimals) return total.toString();
  const sign = total < 0 ? "-" : "";
  const digits = (total < 0 ? -total : total).toString().padStart(decimals + 1, "0");
  return sign + digits.slice(0, -decimals) + "." + digits.slice(-decimals);
}

// Keep reading the local roster saved by earlier TSV builds.
function parseRoster(text: string): Employee[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  if (lines.shift()?.trim().toLowerCase() !== "ma_bp\tma_nv\tten_nv" || !lines.length)
    throw new Error("Cần tệp TSV UTF-8 có tiêu đề ma_bp, ma_nv, ten_nv, phân cách bằng Tab.");
  const seen = new Set<string>();
  return lines.map((line, index) => {
    const parts = line.split("\t").map(value => value.trim());
    const [department, code, name] = parts;
    if (parts.length !== 3 || !department || !code || !name)
      throw new Error(`Dòng ${index + 2} cần đủ mã bộ phận, mã nhân viên và tên.`);
    const key = employeeKey(code);
    if (seen.has(key)) throw new Error(`Mã nhân viên bị trùng: ${code}.`);
    seen.add(key);
    return { department: employeeKey(department), code, name };
  });
}

const rosterHeaders = ["ma_bp", "ma_nv", "ten_nv"];

async function readRosterWorkbook(file: File) {
  const { default: { Workbook } } = await import("exceljs");
  const workbook = new Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet || rosterHeaders.some((name, index) => sheet.getCell(1, index + 1).text.trim().toLowerCase() !== name))
    throw new Error("Sheet đầu tiên cần có ba cột ma_bp, ma_nv, ten_nv theo đúng thứ tự.");

  const rows = [rosterHeaders.join("\t")];
  sheet.eachRow((row, number) => {
    if (number === 1) return;
    const values = rosterHeaders.map((_, index) => row.getCell(index + 1).text.trim());
    if (!values.some(Boolean)) return;
    if (values.some(value => /[\t\r\n]/.test(value)))
      throw new Error(`Dòng ${number} chứa ký tự Tab hoặc xuống dòng trong ô.`);
    rows.push(values.join("\t"));
  });
  return parseRoster(rows.join("\n"));
}

async function exportRosterTemplate() {
  const { default: { Workbook } } = await import("exceljs");
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet("Nhan vien");
  sheet.columns = rosterHeaders.map((header, index) => ({
    header, width: index === 2 ? 32 : 18, style: { numFmt: "@" },
  }));
  sheet.getRow(1).font = { bold: true };
  const bytes = new Uint8Array(await workbook.xlsx.writeBuffer());
  const base64 = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""));
  await request("requestTracking.exportTemplate", { base64 });
}

function usePinnedColumn(view: string) {
  const key = "lscode.qlyc.freeze." + view;
  const [column, setColumn] = useState(() => {
    try { return localStorage.getItem(key) ?? ""; }
    catch { return ""; }
  });
  function update(name: string) {
    setColumn(name);
    try {
      if (name) localStorage.setItem(key, name);
      else localStorage.removeItem(key);
    } catch { /* Storage may be disabled in the current WebView. */ }
  }
  return [column, update] as const;
}

function useFrozenColumns(root: React.RefObject<HTMLDivElement>, count: number, table: Table) {
  useLayoutEffect(() => {
    const grid = root.current?.classList.contains("request-statistics-scroll")
      ? root.current : root.current?.querySelector<HTMLDivElement>(".data-grid");
    const head = grid?.querySelector("thead");
    if (!grid || !head || !count) return;
    const headers = Array.from(head.querySelectorAll<HTMLTableCellElement>("th:not([scope=colgroup])"));
    const rules = document.createElement("style");
    grid.append(rules);
    grid.dataset.pinned = "true";
    const selector = grid.classList.contains("data-grid") ? ".request-tracking-content .data-grid" : ".request-statistics-scroll";
    const measure = () => {
      let left = 0;
      const css: string[] = [];
      for (const [index, header] of headers.slice(0, count).entries()) {
        const width = header.getBoundingClientRect().width;
        if (left + width > grid.clientWidth - 56) break;
        const cell = index < 2 || head.rows.length === 1
          ? "thead tr:first-child > :nth-child(" + (index + 1) + ")"
          : "thead tr:nth-child(2) > :nth-child(" + (index - 1) + ")";
        css.push(selector + "[data-pinned] :is(" + cell + ",tbody tr:not(.request-department) > :nth-child(" +
          (index + 1) + "):not([colspan])){position:sticky;left:" + left + "px;z-index:1;border-inline-end:1px solid var(--border-strong)}");
        left += width;
      }
      grid.style.scrollPaddingLeft = left + "px";
      rules.textContent = css.join("\n");
    };
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    headers.forEach(header => observer.observe(header));
    measure();
    return () => {
      observer.disconnect();
      rules.remove();
      delete grid.dataset.pinned;
      grid.style.scrollPaddingLeft = "";
    };
  }, [root, count, table]);
}

function StatisticsGrid({ table }: { table: Table }) {
  const [roster, setRoster] = useState<Employee[]>(() => {
    try { return parseRoster(localStorage.getItem(rosterKey) ?? ""); }
    catch { return []; }
  });
  const [department, setDepartment] = useState("LTHO");
  const [pinned, setPinned] = usePinnedColumn("statistics");
  const [active, setActive] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const month = `T${new Date().getMonth() + 1}`;
  const [selection, setSelection] = useState<{ start: number[]; end: number[] }>();
  const [showRequests, setShowRequests] = useState(true);
  const [showQuantity, setShowQuantity] = useState(true);
  const [sort, setSort] = useState<{ column: string; descending: boolean }>();
  const [importError, setImportError] = useState("");
  const [importCount, setImportCount] = useState<number>();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    if (importCount === undefined) return;
    const timeout = window.setTimeout(() => setImportCount(undefined), 6000);
    return () => window.clearTimeout(timeout);
  }, [importCount]);
  useEffect(() => setSelection(undefined), [table, roster, department, sort, showRequests, showQuantity]);
  const groups = useMemo(() => {
    const employees = new Map(roster.map(person => [employeeKey(person.code), person]));
    const codeIndex = table.columns.indexOf("Nhân viên");
    const groups = new Map<string, { code: string; name: string; data: typeof table.rows[number] }[]>();
    for (const data of table.rows) {
      const code = data[codeIndex] ?? "";
      const employee = employees.get(employeeKey(code));
      if (!employee?.department) continue;
      const key = employee.department;
      const row = { code, name: employee.name, data };
      const group = groups.get(key);
      if (group) group.push(row);
      else groups.set(key, [row]);
    }
    return groups;
  }, [table, roster]);
  const departments = [...groups.keys()].sort((a, b) => a.localeCompare(b, "vi"));
  const departmentOptions = [...new Set(["LTHO", ...roster.map(person => person.department)])].sort();
  const columns = periods.flatMap(period => {
    const metrics = [
      ...(showRequests ? [{ column: period.requests, label: "Số yêu cầu", quantity: false }] : []),
      ...(showQuantity ? [{ column: period.quantity, label: "Số lượng", quantity: true }] : []),
    ];
    return metrics.length ? [{ ...period, metrics }] : [];
  });
  const names = ["Mã NV", "Nhân viên", ...columns.flatMap(period => period.metrics.map(metric => metric.column))];
  const frozen = names.indexOf(pinned) + 1;
  useFrozenColumns(scroll, frozen, table);
  useEffect(() => {
    const element = scroll.current;
    const target = element?.querySelector("[data-current-month]");
    if (element && target) element.scrollLeft += target.getBoundingClientRect().left
      - element.getBoundingClientRect().left - (parseFloat(element.style.scrollPaddingLeft) || 0);
  }, [table, month, showRequests, showQuantity, frozen]);
  const visibleGroups = departments.filter(key => !department || key === department);
  const columnCount = 2 + columns.reduce((count, period) => count + period.metrics.length, 0);
  const value = (row: typeof table.rows[number], column: string) => row[table.columns.indexOf(column)] ?? "";
  const withinSelection = (row: number, column: number) => selection && [row, column].every((value, index) =>
    value >= Math.min(selection.start[index], selection.end[index]) &&
    value <= Math.max(selection.start[index], selection.end[index]));
  function cell(row: number, column: number) {
    return {
      "data-cell": `${row}:${column}`,
      "data-selected": withinSelection(row, column) ? "true" : undefined,
      onPointerDown: (event: React.PointerEvent) => {
        if (event.button !== 0) return;
        event.preventDefault();
        setActive(column);
        scroll.current?.focus({ preventScroll: true });
        setSelection(previous => ({ start: event.shiftKey && previous ? previous.start : [row, column], end: [row, column] }));
      },
      onPointerEnter: (event: React.PointerEvent) => {
        if (event.buttons === 1) setSelection(previous => previous && { ...previous, end: [row, column] });
      },
    };
  }
  function header(column: string, label: string, rowSpan?: number) {
    const direction = sort?.column === column ? sort.descending ? "descending" : "ascending" : undefined;
    return <th key={column} scope="col" rowSpan={rowSpan} aria-sort={direction}
      className={column === "code" || column === "name" ? `request-identity request-${column}` : undefined}>
      <button type="button" aria-label={column === "code" || column === "name" ? label : column + " · " + label}
        onClick={() => {
          setActive(column === "code" ? 0 : column === "name" ? 1 : names.indexOf(column));
          setSort(direction === "ascending" ? { column, descending: true }
          : direction === "descending" ? undefined : { column, descending: false });
        }}>
        {label}{direction && <span aria-hidden> {direction === "ascending" ? "↑" : "↓"}</span>}
      </button>
    </th>;
  }
  return <div className="request-statistics">
    <div className="request-statistics-controls">
      <IconButton label="Xuất mẫu Excel" disabled={exporting} onClick={() => {
        setImportError("");
        setExporting(true);
        void exportRosterTemplate().catch(error => setImportError((error as Error).message)).finally(() => setExporting(false));
      }}><Download size={16} /></IconButton>
      <IconButton label="Import Excel" disabled={importing} onClick={() => fileInput.current?.click()}><Upload size={16} /></IconButton>
        <input ref={fileInput} hidden type="file" accept=".xlsx" disabled={importing} onChange={async event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          setImportError("");
          setImportCount(undefined);
          setImporting(true);
          try {
            const employees = await readRosterWorkbook(file);
            const byCode = new Map(roster.map(person => [employeeKey(person.code), person]));
            for (const person of employees) byCode.set(employeeKey(person.code), person);
            const merged = [...byCode.values()];
            const rows = merged.map(({ department, code, name }) => [department, code, name].join("\t"));
            localStorage.setItem(rosterKey, [rosterHeaders.join("\t"), ...rows].join("\n"));
            setRoster(merged);
            setDepartment("LTHO");
            setImportCount(employees.length);
          } catch (error) { setImportError((error as Error).message); }
          finally { setImporting(false); }
        }} />
      <Select label="Mã bộ phận" value={department} onChange={setDepartment} floating
        options={[{ value: "", label: "Tất cả bộ phận" }, ...departmentOptions.map(code => ({ value: code, label: code }))]} />
      <Button onClick={() => setPinned(frozen ? "" : names[active])}>
        {frozen ? "Bỏ đóng băng cột" : "Đóng băng đến cột " + names[active]}
      </Button>
      <label><input type="checkbox" checked={showRequests} onChange={e => {
        setShowRequests(e.target.checked); setSort(undefined); setActive(0);
      }} /> Số yêu cầu</label>
      <label><input type="checkbox" checked={showQuantity} onChange={e => {
        setShowQuantity(e.target.checked); setSort(undefined); setActive(0);
      }} /> Số lượng</label>
      <span className="request-statistics-import-status" role="status">
        {importCount !== undefined && `Đã nhập ${importCount} nhân viên.`}
      </span>
    </div>
    {importError && <p className="request-tracking-error" role="alert">{importError}</p>}
    <div ref={scroll} className="request-statistics-scroll" tabIndex={0}
      aria-label="Bảng thống kê xử lý yêu cầu" onKeyDown={event => {
        if (event.key === "Escape") setSelection(undefined);
        if (!selection || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "c") return;
        event.preventDefault();
        const rows = new Map<number, string[]>();
        for (const element of event.currentTarget.querySelectorAll<HTMLElement>('[data-selected="true"][data-cell]')) {
          const row = Number(element.dataset.cell?.split(":")[0]);
          const cells = rows.get(row) ?? [];
          cells.push((element.textContent ?? "").replace(/[\r\n\t]/g, " "));
          rows.set(row, cells);
        }
        void writeClipboard([...rows.values()].map(cells => cells.join("\t")).join("\r\n"))
          .catch(error => setImportError((error as Error).message));
      }}>
      <table>
        <thead>
          <tr>{header("code", "Mã NV", columns.length ? 2 : undefined)}{header("name", "Nhân viên", columns.length ? 2 : undefined)}
            {columns.map(period => <th key={period.label} colSpan={period.metrics.length} scope="colgroup"
              data-current-month={period.label === month ? "" : undefined}>{period.label}</th>)}
          </tr>
          {columns.length > 0 && <tr>{columns.flatMap(period => period.metrics.map(metric => header(metric.column, metric.label)))}</tr>}
        </thead>
        {visibleGroups.map(key => {
          const rows = groups.get(key) ?? [];
          const groupIndex = departments.indexOf(key);
          const offset = departments.slice(0, groupIndex).reduce((sum, name) => sum + (groups.get(name)?.length ?? 0) + 1, 0);
          const metrics = columns.flatMap(period => period.metrics);
          const ordered = sort ? [...rows].sort((left, right) => {
            const column = sort.column;
            const comparison = column === "code" || column === "name"
              ? left[column].localeCompare(right[column], "vi", { numeric: true })
              : Number(value(left.data, column)) - Number(value(right.data, column));
            return sort.descending ? -comparison : comparison;
          }) : rows;
          return <tbody key={key}>
            <tr className="request-department" data-tone={groupIndex % 5}><th scope="rowgroup" colSpan={columnCount}>
              <span>{key} · {rows.length}</span>
            </th></tr>
            {ordered.map((row, index) => <tr key={row.code}>
              <td className="request-identity request-code" {...cell(offset + index, 0)}>{row.code}</td>
              <th className="request-identity request-name" scope="row" {...cell(offset + index, 1)}>{row.name}</th>
              {metrics.map((metric, column) => <td key={metric.column}
                {...cell(offset + index, column + 2)}
                className={metric.quantity ? "request-quantity" : undefined}>{displayNumber(value(row.data, metric.column))}</td>)}
            </tr>)}
            <tr className="request-department-total">
              <th className="request-identity request-code" scope="row" {...cell(offset + rows.length, 0)}>Tổng {key}</th>
              <td className="request-identity request-name" {...cell(offset + rows.length, 1)} />
              {metrics.map((metric, column) => {
                const decimals = metric.column.startsWith("TB ") ? 2 : metric.quantity ? 4 : 0;
                return <td key={metric.column} {...cell(offset + rows.length, column + 2)}>
                  {displayNumber(subtotal(rows.map(row => value(row.data, metric.column)), decimals))}
                </td>;
              })}
            </tr>
          </tbody>;
        })}
      </table>
      {!visibleGroups.length && <div className="empty">{roster.length ? "Bộ phận đã chọn chưa có số liệu." : "Import Excel để gán bộ phận cho nhân viên."}</div>}
    </div>
  </div>;
}
const isoDate = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

function RequestDate({ label, value, onChange, disabled, optional }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean; optional?: boolean;
}) {
  const [text, setText] = useState(value.split("-").reverse().join("/"));
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(new Date());
  const [yearText, setYearText] = useState("");
  useLayoutEffect(() => {
    const popup = calendar.current;
    const field = anchor.current;
    if (!open || !popup || !field) return;
    popup.setAttribute("popover", "manual");
    popup.showPopover();
    const place = () => {
      const rect = field.getBoundingClientRect();
      const space = window.innerHeight - rect.bottom - 12;
      const above = space < 265 && rect.top > space;
      popup.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - popup.offsetWidth - 8)) + "px";
      popup.style.top = above ? "auto" : rect.bottom + 4 + "px";
      popup.style.bottom = above ? window.innerHeight - rect.top + 4 + "px" : "auto";
      popup.style.maxHeight = Math.max(100, above ? rect.top - 12 : space) + "px";
    };
    const outside = (event: Event) => {
      if (!popup.contains(event.target as Node) && !field.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || popup.querySelector('[aria-expanded="true"]')) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      field.querySelector("button")?.focus();
    };
    place();
    document.addEventListener("keydown", escape, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("keydown", escape, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);
  const year = month.getFullYear();
  const index = month.getMonth();
  function navigate(nextYear: number, nextMonth: number) {
    const next = new Date(nextYear, nextMonth, 1);
    if (next.getFullYear() < 1000 || next.getFullYear() > 9999) return;
    setMonth(next);
    setYearText(String(next.getFullYear()));
  }
  const first = (new Date(year, index, 1).getDay() + 6) % 7;
  const days = new Date(year, index + 1, 0).getDate();
  const today = isoDate(new Date());
  const invalid = !value && (!!text || !optional);
  function choose(next: string) {
    setText(next.split("-").reverse().join("/"));
    onChange(next);
    setOpen(false);
  }
  return <div className="request-date">
    <span>{label}</span>
    <div ref={anchor}>
      <input aria-label={label} placeholder="dd/MM/yyyy" value={text} disabled={disabled} maxLength={10}
        required={!optional} aria-invalid={invalid} pattern="\d{2}/\d{2}/\d{4}"
        onChange={event => {
          const raw = event.target.value;
          setText(raw);
          const iso = inputDate(raw);
          const date = new Date(iso + "T00:00:00");
          onChange(/^\d{2}\/\d{2}\/\d{4}$/.test(raw) && Number.isFinite(date.getTime()) && isoDate(date) === iso ? iso : "");
        }} />
      <IconButton type="button" aria-expanded={open} aria-haspopup="dialog" label={"Chọn lịch " + label} disabled={disabled} onClick={() => {
        if (open) { setOpen(false); return; }
        const selected = new Date((value || today) + "T00:00:00");
        navigate(selected.getFullYear(), selected.getMonth());
        setOpen(true);
      }}><CalendarDays size={16} /></IconButton>
    </div>
    {open && <div ref={calendar} role="dialog" aria-label={label} className="request-calendar">
      <div className="calendar-month">
        <IconButton type="button" label="Tháng trước" onClick={() => navigate(year, index - 1)}><ChevronLeft size={16} /></IconButton>
        <Select floating popupMinWidth={120} label="Tháng" value={String(index)}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i), label: "Tháng " + (i + 1) }))}
          onChange={next => navigate(year, Number(next))} />
        <input aria-label="Năm" inputMode="numeric" maxLength={4} value={yearText}
          onFocus={event => event.target.select()}
          onChange={event => {
            const next = event.target.value.replace(/\D/g, "");
            setYearText(next);
            if (Number(next) >= 1000) navigate(Number(next), index);
          }}
          onBlur={() => setYearText(String(year))}
          onKeyDown={event => {
            if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              navigate(year + (event.key === "ArrowUp" ? 1 : -1), index);
            }
          }} />
        <IconButton type="button" label="Tháng sau" onClick={() => navigate(year, index + 1)}><ChevronRight size={16} /></IconButton>
      </div>
      <div className="calendar-days">
        {["T2","T3","T4","T5","T6","T7","CN"].map(day => <b key={day}>{day}</b>)}
        {Array.from({ length: days }, (_, i) => {
          const iso = isoDate(new Date(year, index, i + 1));
          return <Button type="button" key={iso} variant={iso === value ? "primary" : "ghost"}
            aria-label={iso.split("-").reverse().join("/")} aria-current={iso === today ? "date" : undefined}
            style={{ gridColumnStart: i === 0 ? first + 1 : undefined }} onClick={() => choose(iso)}>{i + 1}</Button>;
        })}
      </div>
      <div className="calendar-month">
        <Button type="button" onClick={() => choose(today)}>Hôm nay</Button>
        {optional && <Button type="button" onClick={() => choose("")}>Xóa ngày</Button>}
      </div>
    </div>}
  </div>;
}

type RequestDetails = { developer: string; tester: string; start: string; end: string };
const inputDate = (date: string) => date.split("/").reverse().join("-");

function RequestEditor({ details, requestId, original, categories, onClose, onSaved }: {
  details: RequestDetails; requestId: string; original: string; categories: Table; onClose: () => void; onSaved: () => void;
}) {
  const [start, setStart] = useState(details.start);
  const [end, setEnd] = useState(details.end);
  const schedule = start !== details.start || end !== details.end ? {
    start: start || null, end: end || null, originalStart: details.start || null, originalEnd: details.end || null,
  } : undefined;
  const [status, setStatus] = useState(original);
  const [options, setOptions] = useState<Table>(emptyTable);
  const [initialRows] = useState(() => categories.rows.map(row => {
    const copy = [...row];
    copy[3] = String(Math.trunc(Number(row[3])));
    return copy;
  }));
  const [rows, setRows] = useState(initialRows);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    void request<Table>("requestTracking.statuses").then(setOptions, e => setError(e.message));
  }, []);

  function update(index: number, selected: boolean, quantity: string) {
    setRows(previous => previous.map((row, i) => {
      if (i !== index) return row;
      const next = [...row];
      next[2] = selected ? "1" : "0";
      if (selected && initialRows[index][2] !== "1") {
        next[4] = details.developer;
        next[5] = details.tester;
      }
      next[3] = selected ? quantity : "0";
      return next;
    }));
  }

  const changes = rows.flatMap(([code, , selected, quantity, , , line], i) => {
    if (rows[i] === initialRows[i]) return [];
    const [, , oldSelected, oldQuantity] = categories.rows[i];
    if (selected === oldSelected && Number(quantity) === Number(oldQuantity)) return [];
    return [{ code, line, oldSelected: Number(oldSelected), oldQuantity: Number(oldQuantity),
      selected: Number(selected), quantity: Number(quantity) }];
  });

  async function save() {
    setSaving(true);
    try {
      await request("requestTracking.save", { requestId, original, status, changes, schedule });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return <Modal className="request-edit-modal" title={`Sửa yêu cầu · ${requestId}`} onClose={() => { if (!saving) onClose(); }}>
    <form className="request-edit" onSubmit={event => {
      event.preventDefault();
      if (event.currentTarget.querySelector('[aria-invalid="true"]')) {
        setError("Ngày không hợp lệ. Nhập theo định dạng dd/MM/yyyy.");
        return;
      }
      void save();
    }}>
      <div>Trạng thái yêu cầu
        <Select floating disabled={saving} label="Trạng thái yêu cầu" value={status} onChange={setStatus}
          renderOption={({ value, label }) => <span className="request-status-option">
            <b className="request-code-chip">{value || "—"}</b>{label.split(" · ").at(-1)}
          </span>}
          options={[
            ...options.rows.some(([code]) => code === original) ? [] : [{ value: original, label: original || "Chưa có" }],
            ...options.rows.map(([code, name]) => ({ value: code!, label: `${code} · ${name}` })),
          ]} />
      </div>
      <div className="request-schedule">
        <RequestDate optional label="Ngày lập trình dự kiến từ" value={start} disabled={saving} onChange={setStart} />
        <RequestDate optional label="Đến ngày" value={end} disabled={saving} onChange={setEnd} />
      </div>
      <div className="request-edit-list">
        <div className="request-edit-columns"><strong>Category</strong><strong>Số lượng</strong><strong>Lập trình</strong><strong>Tester</strong></div>
        {rows.map(([code, name, selected, quantity, developer, tester], index) => <div key={code}
          onClick={event => {
            if (!saving && !(event.target as Element).closest("label,input")) update(index, selected !== "1", "1");
          }}>
          <label><input type="checkbox" checked={selected === "1"} disabled={saving}
            onChange={event => update(index, event.target.checked, "1")} />
            {name}</label>
          <input type="number" min="0" step="1" inputMode="numeric" required aria-label={`Số lượng ${name}`}
            disabled={saving || selected !== "1"} value={quantity ?? ""}
            onChange={event => update(index, true, event.target.value)} />
          <span>{selected === "1" && developer || "—"}</span>
          <span>{selected === "1" && tester || "—"}</span>
        </div>)}
      </div>
      {error && <p role="alert" className="request-tracking-error">{error}</p>}
      <div className="request-edit-actions">
        <Button type="button" disabled={saving} onClick={onClose}>Hủy</Button>
        <Button type="submit" variant="primary" disabled={saving || (status === original && !changes.length && !schedule)}>
          {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  </Modal>;
}

function RequestCategories({ details, requestId, status, onSaved, busy }: {
  details: RequestDetails; requestId: string; status: string; onSaved: () => void; busy: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [categorySort, setCategorySort] = useState({ index: -1, direction: 1 });
  const [result, setResult] = useState<Table | Error>();
  useEffect(() => {
    if (!requestId) return;
    let active = true;
    void request<Table>("requestTracking.categories", { requestId }).then(
      table => { if (active) setResult(table); },
      error => { if (active) setResult(new Error((error as Error).message)); },
    );
    return () => { active = false; };
  }, [requestId]);

  useEffect(() => {
    if (!requestId || busy || editing || !result || result instanceof Error) return;
    function editShortcut(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.key.toLowerCase() !== "e") return;
      if (!(event.target instanceof Element && event.target.closest("dialog.request-tracking-modal"))) return;
      event.preventDefault();
      event.stopPropagation();
      setEditing(true);
    }
    window.addEventListener("keydown", editShortcut, true);
    return () => window.removeEventListener("keydown", editShortcut, true);
  }, [requestId, busy, editing, result]);

  return <section className="request-category" aria-labelledby="request-category-title">
    <div className="request-tracking-heading">
      <strong id="request-category-title">Category</strong>
      {requestId && <span title={requestId}>{requestId}</span>}
      {result && !(result instanceof Error) && <Button disabled={busy} aria-keyshortcuts="Control+E" title="Sửa yêu cầu (Ctrl+E)" onClick={() => setEditing(true)}>Sửa yêu cầu · Ctrl+E</Button>}
      {editing && result && !(result instanceof Error) && <RequestEditor details={details} requestId={requestId} original={status}
        categories={result} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onSaved(); }} />}
    </div>
    {!requestId ? <div className="empty">Chọn một yêu cầu để xem đầu mục.</div>
      : !result ? <div className="empty" role="status">Đang tải đầu mục…</div>
      : result instanceof Error ? <p className="request-tracking-error" role="alert">{result.message}</p>
      : !result.rows.length ? <div className="empty">Chưa có đầu mục.</div>
      : <div className="request-category-scroll scrollbar-clean" role="region" aria-label="Bảng đầu mục" tabIndex={0}>
        <table>
          <thead>
            <tr>{["Chọn", "Đầu mục", "Số lượng", "Lập trình", "Tester"].map((name, i) => {
              const index = [2, 1, 3, 4, 5][i];
              const selected = categorySort.index === index;
              return <th scope="col" key={name} aria-sort={selected ? categorySort.direction === 1 ? "ascending" : "descending" : "none"}>
                <button onClick={() => setCategorySort({ index, direction: selected ? -categorySort.direction : 1 })}>
                  {name}{selected && (categorySort.direction === 1 ? " ↑" : " ↓")}
                </button>
              </th>;
            })}</tr>
          </thead>
          <tbody>{[...result.rows].sort((a, b) => {
            const { index, direction } = categorySort;
            if (index < 0) return 0;
            return direction * (index === 3 ? Number(a[index]) - Number(b[index])
              : (a[index] ?? "").localeCompare(b[index] ?? "", "vi"));
          }).map(([code, name, selected, quantity, developer, tester]) => <tr key={code}>
            <td><input type="checkbox" aria-label={name ?? code ?? "Đầu mục"} checked={selected === "1"} disabled /></td>
            <th scope="row">{name || "—"}</th>
            <td>{displayNumber(quantity || "0")}</td>
            <td>{developer || "—"}</td>
            <td>{tester || "—"}</td>
          </tr>)}</tbody>
        </table>
      </div>}
  </section>;
}

export function RequestTracking({ onClose, initialMode, onBack }: {
  onBack: () => void;
  onClose: () => void; initialMode: "requests" | "errors" | "statistics";
}) {
  const today = useMemo(() => new Date(), []);
  const first = useMemo(() => new Date(today.getFullYear(), today.getMonth(), 1), [today]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState("");
  const [developer, setDeveloper] = useState("");
  const [tester, setTester] = useState("");
  const [statuses, setStatuses] = useState("");
  const [split, setSplit] = useState(60);
  const [active, setActive] = useState(0);
  const [pinnedColumn, setPinnedColumn] = usePinnedColumn(initialMode);
  const panel = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<{ column: number; descending: boolean }>();
  const [notice, setNotice] = useState("");
  const userEdited = useRef(false);
  const [from, setFrom] = useState(isoDate(first));
  const [to, setTo] = useState(isoDate(today));
  const [year, setYear] = useState(String(today.getFullYear()));
  const mode = initialMode;
  const [project, setProject] = useState("");
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const dueDates = [isoDate(today), isoDate(tomorrow)];
  const [table, setTable] = useState<Table>(emptyTable);
  const [requestRevision, setRequestRevision] = useState(0);
  const [requestId, setRequestId] = useState("");
  const requestIdIndex = table.columns.indexOf("Số yêu cầu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void request<{ defaultUser?: string }>("requestTracking.info")
      .then((info) => {
        if (!active) return;
        setDeveloper(info.defaultUser?.trim() ?? "");
        if (!userEdited.current) setUser(info.defaultUser?.trim() ?? "");
      })
      .catch(() => {})
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (initialMode === "errors") void loadErrors();
    if (initialMode === "statistics") void loadStatistics();
  }, [ready, initialMode]);

  async function loadRequests(savedId = "") {
    setNotice(savedId ? `Đã lưu ${savedId}` : "");
    setBusy(true); setError("");
    try {
      const requests = await request<Table>("requestTracking.list", { user, from, to, statuses, project });
      setTable(requests);
      const idIndex = requests.columns.indexOf("Số yêu cầu");
      const current = requests.rows.find(row => row[idIndex] === savedId) ?? requests.rows[0];
      setRequestId(current?.[idIndex]?.trim() ?? "");
      setRequestRevision(previous => previous + 1);

    } catch (exception) {
      setError((exception as Error).message);
    } finally { setBusy(false); }
  }
  async function loadErrors() {
    setBusy(true);
    setError("");
    try {
      setTable(await request<Table>("requestTracking.errors", { user: developer, tester, from, to, project }));
    } catch (exception) {
      setTable(emptyTable);
      setError((exception as Error).message);
    } finally { setBusy(false); }
  }

  async function loadStatistics(selectedYear = Number(year)) {
    setBusy(true); setError("");
    try {
      setTable(await request<Table>("requestTracking.statistics", { year: selectedYear }));

    } catch (exception) {
      setError((exception as Error).message);
    } finally { setBusy(false); }
  }

  const sorted = useMemo(() => {
    if (!order) return table;
    const key = (row: Table["rows"][number]) => {
      const value = row[order.column] ?? "";
      return value.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, "$3-$2-$1");
    };
    const compare = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
    return { ...table, rows: [...table.rows].sort((a, b) =>
      compare.compare(key(a), key(b)) * (order.descending ? -1 : 1)) };
  }, [table, order]);
  const actions = { ...order, active: setActive, sort: (column: number) =>
    setOrder(old => ({ column, descending: old?.column === column && !old.descending })) };
  const freeze = table.columns.indexOf(pinnedColumn);
  useFrozenColumns(panel, freeze < 0 ? 0 : freeze + 2, sorted);
  const current = table.rows.find(row => row[requestIdIndex] === requestId);
  const field = (name: string) => current?.[table.columns.indexOf(name)] ?? "";
  return (
    <Modal title={mode === "requests" ? "QLYC" : mode === "errors" ? "Xem lỗi" : "Thống kê"}
      headerActions={<Button onClick={onBack}><ArrowLeft size={15} /> Quay lại</Button>} onClose={onClose} wide className="request-tracking-modal">
      <div className="request-tracking-body">
        <div className="request-tracking-toolbar">
          {mode !== "statistics" && <label><span>Dự án</span><input placeholder="Tất cả" value={project}
            onChange={event => setProject(event.target.value)} /></label>}
          {mode === "errors" ? <>
            <label><span>Lập trình</span><input value={developer} placeholder="Tất cả" onChange={event => setDeveloper(event.target.value)} /></label>
            <label><span>Tester</span><input value={tester} placeholder="Tất cả" onChange={event => setTester(event.target.value)} /></label>
            <RequestDate label="Từ ngày OK" value={from} onChange={setFrom} />
            <RequestDate label="Đến ngày OK" value={to} onChange={setTo} />
            <Button variant="primary" disabled={busy || !from || !to} onClick={() => void loadErrors()}>{busy ? "Đang tải…" : "Tải dữ liệu"}</Button>
          </> : mode === "requests" ? <>
            <label><span>Người xử lý</span><input value={user} onChange={(event) => {
              userEdited.current = true;
              setUser(event.target.value);
            }} placeholder="Tất cả" /></label>
            <label><span>Trạng thái</span><input value={statuses} placeholder="VD: HT, OK"
              onChange={event => setStatuses(event.target.value)} /></label>
            <RequestDate label="Từ ngày duyệt" value={from} onChange={setFrom} />
            <RequestDate label="Đến ngày duyệt" value={to} onChange={setTo} />
            <Button variant="primary" disabled={busy || !ready || !from || !to} onClick={() => void loadRequests()}>{busy ? "Đang tải…" : "Tải dữ liệu"}</Button>
          </> : <>
            <label><span>Năm</span><input className="request-year" type="number" min="2000" max="9999" value={year}
              onChange={(event) => setYear(event.target.value)} /></label>
            <Button variant="primary" disabled={busy} onClick={() => void loadStatistics()}>{busy ? "Đang tải…" : "Xem thống kê"}</Button>
          </>}
        </div>
        <div className="request-tracking-heading">
          <strong>{mode === "statistics" ? "Request Processing Statistics" : mode === "errors" ? "Danh sách lỗi" : "Danh sách yêu cầu"}</strong>
          {mode !== "statistics" && <>
            <span role="status">{notice}</span>
            <Button disabled={!table.columns.length} onClick={() => setPinnedColumn(freeze < 0 ? table.columns[active] : "")}>
              {freeze >= 0 ? "Bỏ đóng băng cột" : "Đóng băng đến cột " + (table.columns[active] ?? "đang chọn")}
            </Button>
          </>}
          <span>{table.rows.length ? `${table.rows.length} dòng` : "Chưa có dữ liệu"}</span>
        </div>
        {error && <p className="request-tracking-error" role="alert">{error}</p>}
        {!ready ? <div className="empty" role="status">Đang kiểm tra kết nối QLYC…</div>
          : mode === "statistics" ? table.columns.length ? <StatisticsGrid table={table} /> : <div className="empty">Chưa có dữ liệu thống kê.</div>
          : mode === "errors" ? <div className="request-tracking-content request-errors" ref={panel}>
              {table.rows.length ? <DataGrid table={sorted} actions={actions} rangeSelection /> :
                <div className="empty">{busy ? "Đang tải lỗi…" : "Không có lỗi phù hợp."}</div>}
            </div>
          : <div className="request-tracking-content" ref={panel} style={{ "--split": split + "%" } as React.CSSProperties}>
            {table.columns.length ? <DataGrid table={sorted} actions={actions} rangeSelection
              renderCell={(column, value) => {
                if (column === "Trạng thái") return <span className="request-code-chip">{value}</span>;
                if (column === "Hạn hoàn thành" && dueDates.includes(inputDate(value)))
                  return <strong className="request-due">{value}</strong>;
                return value;
              }}
              onRow={row => setRequestId(row[requestIdIndex]?.trim() ?? "")}
              rowClassName={row => requestId && row[requestIdIndex]?.trim() === requestId ? "request-selected" : undefined} />
              : <div className="empty">{busy ? "Đang tải dữ liệu…" : "Chọn điều kiện rồi tải dữ liệu."}</div>}
            <input className="request-divider" type="range" min={25} max={75} value={split}
              aria-label="Kích thước danh sách yêu cầu" onChange={e => setSplit(Number(e.target.value))}
              title="Kéo để đổi kích thước · Nhấp đúp để đặt lại"
              onPointerDown={e => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={e => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const rect = panel.current!.getBoundingClientRect();
                const ratio = window.innerWidth <= 960 ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width;
                setSplit(Math.max(25, Math.min(75, Math.round(100 * ratio))));
              }}
              onDoubleClick={() => setSplit(60)} />
            <RequestCategories key={JSON.stringify([requestRevision, requestId])} requestId={requestId}
              busy={busy} status={field("Trạng thái")} details={{
                developer: field("Người xử lý"), tester: field("Tester"),
                start: inputDate(field("LT dự kiến từ")), end: inputDate(field("LT dự kiến đến")),
              }}
              onSaved={() => void loadRequests(requestId)} />
          </div>}
      </div>
    </Modal>
  );
}
