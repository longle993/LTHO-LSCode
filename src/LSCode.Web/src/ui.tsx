import { writeClipboard } from "./bridge";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useId } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { X, ChevronDown, Check, CircleAlert, CheckCircle2, Info } from "lucide-react";
import { createPortal } from "react-dom";
import type { Table } from "./bridge";
export function WorkbenchNotice({ error, status, errorTitle, onClose }: {
  error?: string;
  status?: string;
  errorTitle?: string;
  onClose: () => void;
}) {
  const message = error || status;
  const Icon = error ? CircleAlert : status?.startsWith("Đã") ? CheckCircle2 : Info;
  return createPortal(
    <div className="table-notice-stack" aria-live="polite">
      {message && <div key={message} className={`table-notice ${error ? "error" : "success"}`}
        role={error ? "alert" : "status"}>
        <Icon size={18} className="table-notice-icon" aria-hidden />
        <span className="table-notice-content">
          <strong>{error ? errorTitle ?? "Thao tác thất bại" : "Thông báo"}</strong>
          <span>{message}</span>
        </span>
        <IconButton label="Đóng thông báo" onClick={onClose}><X size={15} /></IconButton>
      </div>}
    </div>, document.body,
  );
}
export function ConfirmDialog({ title, message, confirmLabel = "Tiếp tục", cancelLabel = "Hủy", danger = false, onConfirm, onClose }: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return createPortal(
    <Modal title={title} onClose={onClose} className="confirm-modal">
      <div className="modal-copy">
        <p>{message}</p>
      </div>
      <div className="modal-footer">
        <Button onClick={onClose}>{cancelLabel}</Button>
        <Button variant={danger ? "destructive" : "primary"}
          onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>,
    document.body,
  );
}
export function Button({
  children,
  variant = "outline",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "outline" | "primary" | "secondary" | "ghost" | "destructive";
}) {
  return (
    <button {...props} className={`button ${variant} ${props.className ?? ""}`}>
      {children}
    </button>
  );
}
export function IconButton({
  label,
  children,
  destructive = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; destructive?: boolean }) {
  return (
    <Button
      {...props}
      variant={destructive ? "destructive" : "ghost"}
      className={`icon-button ${className ?? ""}`}
      title={label}
      aria-label={label}
    >
      {children}
    </Button>
  );
}
export function Select({
  value,
  options,
  onChange,
  label,
  disabled = false,
  searchOptions,
  floating = false,
  treeGroups = false,
  renderOption,
  popupMinWidth = 248,
  onContextMenu,
}: {
  value: string;
  options: { value: string; label: string; group?: string }[];
  onChange: (v: string) => void;
  label: string;
  disabled?: boolean;
  searchOptions?: string;
  floating?: boolean;
  treeGroups?: boolean;
  renderOption?: (option: { value: string; label: string }) => ReactNode;
  popupMinWidth?: number;
  onContextMenu?: React.MouseEventHandler<HTMLButtonElement>;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const visible = options.filter(option => !searchOptions ||
    `${option.group ?? ""} ${option.label}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const grouped = new Map<string, typeof options>();
  for (const option of visible) {
    const group = option.group ?? "";
    grouped.set(group, [...(grouped.get(group) ?? []), option]);
  }
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const menu = popup.current;
    const button = trigger.current;
    if (!open || !floating || !menu || !button) return;
    if (typeof menu.showPopover === "function") {
      menu.setAttribute("popover", "manual");
      menu.showPopover();
    }
    const place = () => {
      const rect = button.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const upward = below < 240 && above > below;
      const width = Math.min(Math.max(rect.width, popupMinWidth), window.innerWidth - 24);
      Object.assign(menu.style, {
        width: width + "px",
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) + "px",
        maxHeight: Math.min(treeGroups ? 420 : 280, Math.max(0, upward ? above : below)) + "px",
        top: upward ? "auto" : rect.bottom + 4 + "px",
        bottom: upward ? window.innerHeight - rect.top + 4 + "px" : "auto",
      });
    };
    place();
    menu.querySelector("input")?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      if (menu.hasAttribute("popover") && menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [open, floating, popupMinWidth, treeGroups]);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <div
      className="select"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          root.current?.querySelector("button")?.focus();
        }
        if (
          e.key === "ArrowDown" ||
          e.key === "ArrowUp" ||
          e.key === "Home" ||
          e.key === "End"
        ) {
          if (e.target instanceof HTMLInputElement && (e.key === "Home" || e.key === "End")) return;
          e.preventDefault();
          if (!open) {
            setFilter("");
            if (treeGroups) {
              const selectedGroup = options.find(option => option.value === value)?.group;
              setExpandedGroups(new Set(selectedGroup ? [selectedGroup] : []));
            }
            setOpen(true);
            requestAnimationFrame(() =>
              root.current
                ?.querySelector<HTMLElement>(searchOptions ? "input" : "[role=option]")
                ?.focus({ preventScroll: floating }),
            );
            return;
          }
          const items = Array.from(
            root.current?.querySelectorAll<HTMLButtonElement>(
              treeGroups ? "[role=treeitem]" : "[role=option]",
            ) ?? [],
          );
          const index = items.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? items.length - 1
                : ((index < 0 && e.key === "ArrowUp" ? 0 : index) + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length;
          items[next]?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="select-trigger"
        disabled={disabled}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup={treeGroups ? "tree" : "listbox"}
        aria-controls={open ? listId : undefined}
        onContextMenu={onContextMenu}
        onClick={() => {
          setFilter("");
          if (!open && treeGroups) {
            const selectedGroup = options.find(option => option.value === value)?.group;
            setExpandedGroups(new Set(selectedGroup ? [selectedGroup] : []));
          }
          setOpen(!open);
        }}
      >
        <span
          className="select-value"
          title={options.find((o) => o.value === value)?.label ?? label}
        >
          {options.find((o) => o.value === value)?.label ?? label}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div
          ref={popup}
          id={listId}
          className={floating ? "select-options select-options-floating" : "select-options"}
        >
          {searchOptions && <input type="search" aria-label={searchOptions} placeholder={searchOptions}
            onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
            autoFocus={!floating} value={filter} onChange={event => setFilter(event.target.value)} />}
          <div role={treeGroups ? "tree" : "listbox"} aria-label={label}>
          {treeGroups ? [...grouped].map(([group, groupOptions]) => {
            const expanded = !!filter.trim() || expandedGroups.has(group);
            return <div className="select-option-branch" role="none" key={group}>
              <button type="button" role="treeitem" className="select-option-group-toggle"
                aria-expanded={expanded}
                onClick={() => setExpandedGroups(current => {
                  const next = new Set(current);
                  if (next.has(group)) next.delete(group); else next.add(group);
                  return next;
                })}>
                <span className="select-option-group-label"><ChevronDown size={14} aria-hidden /><strong>{group}</strong></span>
              </button>
              {expanded && <div className="select-option-children" role="group">
                {groupOptions.map(o => <button
                  type="button"
                  role="treeitem"
                  data-select-option
                  aria-selected={o.value === value}
                  key={o.value}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                    root.current?.querySelector("button")?.focus();
                  }}
                >
                  {o.label}
                  {o.value === value && <Check size={14} />}
                </button>)}
              </div>}
            </div>;
          }) : visible.map((o, index) => (
            <Fragment key={`${o.group ?? ""}:${o.value}`}>
            {o.group && (index === 0 || visible[index - 1]?.group !== o.group) &&
              <div className="select-option-group" role="presentation">{o.group}</div>}
            <button
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
                root.current?.querySelector("button")?.focus();
              }}
            >
              {renderOption ? renderOption(o) : o.label}
              {o.value === value && <Check size={14} />}
            </button>
            </Fragment>
          ))}
          </div>
          {!visible.length && <p role="status">Không có kết quả.</p>}
        </div>
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  headerActions,
  wide = false,
  className = "",
  initialFocus,
  returnFocusTo,
}: {
  title: string;
  headerActions?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
  initialFocus?: string;
  returnFocusTo?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = dialog.current!;
    const opener = document.activeElement;
    d.showModal();
    if (initialFocus) Array.from(d.querySelectorAll<HTMLElement>(initialFocus))
      .find(element => element.getClientRects().length > 0)?.focus();
    return () => {
      d.close();
      if (returnFocusTo) requestAnimationFrame(() => {
        if (d.open || document.querySelector("dialog[open]")) return;
        const fallback = document.querySelector<HTMLElement>(returnFocusTo);
        const target = opener instanceof HTMLElement && opener !== document.body && opener.isConnected ? opener : fallback;
        target?.focus();
      });
    };
  }, [initialFocus, returnFocusTo]);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={`modal ${wide ? "wide" : ""} ${className}`.trim()}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-heading">
        <h2 id={titleId}>{title}</h2>
        <div className="modal-heading-actions">
          {headerActions}
          <IconButton label="Đóng" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
      </div>
      {children}
    </dialog>
  );
}
export function DataGrid({
  table,
  onRow,
  onCellDoubleClick,
  rowClassName,
  renderCell,
  actions,
  selectedRows,
  onSelectionChange,
  onRowContextMenu,
  freezeColumns = false,
  goToColumns = false,
  rangeSelection = false,
  followEnd = false,
  rowOffset = 0,
  onInspect,
}: {
  table: Table;
  onRow?: (row: (string | null)[]) => void;
  onCellDoubleClick?: (row: number, column: number, values: (string | null)[]) => void;
  actions?: { sort: (index: number) => void; active: (index: number) => void; column?: number; descending?: boolean };
  renderCell?: (column: string, value: string) => ReactNode;
  rowClassName?: (row: (string | null)[], index: number) => string | undefined;
  selectedRows?: number[];
  onSelectionChange?: (rows: number[]) => void;
  onRowContextMenu?: (row: number, event: React.MouseEvent<HTMLTableRowElement>) => void;
  freezeColumns?: boolean;
  goToColumns?: boolean;
  rangeSelection?: boolean;
  followEnd?: boolean;
  rowOffset?: number;
  onInspect?: () => void;
}) {
  const [selection, setSelection] = useState<{
    r: number;
    c: number;
    endR: number;
    endC: number;
    kind: "cell" | "row" | "column";
  }>();
  const [copyError, setCopyError] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const [columnQuery, setColumnQuery] = useState<string>();
  const columnListId = useId();
  const matchingColumns = columnQuery === undefined ? [] : table.columns.filter(name =>
    name.toLowerCase().includes(columnQuery.trim().toLowerCase()));
  const chosenColumn = columnQuery === undefined || !columnQuery.trim() ? undefined :
    matchingColumns.find(name => name.toLowerCase() === columnQuery.trim().toLowerCase()) ??
      (matchingColumns.length === 1 ? matchingColumns[0] : undefined);
  function closeColumnPicker() {
    setColumnQuery(undefined);
    requestAnimationFrame(() => grid.current?.focus({ preventScroll: true }));
  }
  function goToColumn() {
    if (chosenColumn === undefined) return;
    const column = table.columns.indexOf(chosenColumn);
    const element = grid.current;
    const header = element?.querySelector<HTMLTableCellElement>(`thead th:nth-child(${column + 2})`);
    if (!element || !header) return;
    select(0, column, false, "column");
    if (column > frozenThrough) {
      const frozenWidth = (frozenOffsets.at(-1) ?? 0) +
        (frozenThrough >= 0 ? element.querySelector<HTMLTableCellElement>(`thead th:nth-child(${frozenThrough + 2})`)?.offsetWidth ?? 0 : 0);
      const bounds = element.getBoundingClientRect();
      element.scrollLeft += header.getBoundingClientRect().left - bounds.left - frozenWidth;
    }
    closeColumnPicker();
  }
  const [freezeMenu, setFreezeMenu] = useState<{ column: number; x: number; y: number }>();
  const [frozenThrough, setFrozenThrough] = useState(-1);
  const [frozenOffsets, setFrozenOffsets] = useState<number[]>([]);
  useLayoutEffect(() => {
    if (frozenThrough < 0 || !grid.current) return;
    const headers = Array.from(grid.current.querySelectorAll("thead th")).slice(0, frozenThrough + 2);
    const measure = () => {
      let left = 0;
      setFrozenOffsets(headers.map(header => {
        const offset = left;
        left += header.getBoundingClientRect().width;
        return offset;
      }));
    };
    const observer = new ResizeObserver(measure);
    headers.forEach(header => observer.observe(header));
    measure();
    return () => observer.disconnect();
  }, [frozenThrough, table.columns]);
  useEffect(() => {
    if (!freezeMenu) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" :
          !(event.target instanceof Element && event.target.closest(".result-freeze-menu"))) setFreezeMenu(undefined);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [freezeMenu]);
  const frozenStyle = (index: number, header = false): React.CSSProperties | undefined =>
    frozenThrough >= 0 && index <= frozenThrough + 1 && frozenOffsets[index] !== undefined
      ? { position: "sticky", left: frozenOffsets[index], zIndex: header ? 3 : 1, backgroundColor: "var(--surface)" }
      : undefined;
  const drag = useRef<{
    pointer: number;
    kind: "cell" | "row";
    x: number;
    y: number;
    originX: number;
    originY: number;
    row: number;
    column: number;
    moved: boolean;
  }>();
  useEffect(() => {
    if (selection && selection.endC >= 0) actions?.active(selection.endC);
  }, [selection, actions?.active]);
  const lastClick = useRef<{ row: number; column: number; time: number }>();
  const dragFrame = useRef(0);
  const priorOffset = useRef(rowOffset);
  const rowHeight = 32;
  useEffect(() => () => cancelAnimationFrame(dragFrame.current), []);
  const select = (
    r: number,
    c: number,
    shift = false,
    kind: "cell" | "row" | "column" = "cell",
  ) =>
    setSelection((old) =>
      shift && old
        ? old.endR === r && old.endC === c ? old : { ...old, endR: r, endC: c }
        : { r, c, endR: r, endC: c, kind },
    );
  async function copy(kind = selection?.kind ?? "cell") {
    if (!selection) return;
    const r0 = kind === "column" ? 0 : Math.min(selection.r, selection.endR),
      r1 =
        kind === "column"
          ? table.rows.length - 1
          : Math.max(selection.r, selection.endR);
    const c0 = kind === "row" ? 0 : Math.min(selection.c, selection.endC),
      c1 =
        kind === "row"
          ? table.columns.length - 1
          : Math.max(selection.c, selection.endC);
    const quote = (v: string | null) =>
      /[\t\r\n"]/.test(v ?? "")
        ? '"' + (v ?? "").replaceAll('"', '""') + '"'
        : (v ?? "");
    try {
      await writeClipboard(
        table.rows
          .slice(r0, r1 + 1)
          .map((row) =>
            row
              .slice(c0, c1 + 1)
              .map(quote)
              .join("\t"),
          )
          .join("\r\n"),
      );
      setCopyError("");
    } catch (e) {
      setCopyError((e as Error).message);
    }
  }
  const isSelected = (r: number, c: number) =>
    selection &&
    (selection.kind === "column" ||
      (r >= Math.min(selection.r, selection.endR) &&
        r <= Math.max(selection.r, selection.endR))) &&
    (selection.kind === "row" ||
      (c >= Math.min(selection.c, selection.endC) &&
        c <= Math.max(selection.c, selection.endC)));
  useLayoutEffect(() => {
    const removed = rowOffset - priorOffset.current;
    priorOffset.current = rowOffset;
    if (!rangeSelection) setSelection(undefined);
    else if (removed > 0) {
      if (!followEnd && grid.current)
        grid.current.scrollTop = Math.max(0, grid.current.scrollTop - removed * rowHeight);
      setSelection((old) =>
        old && old.kind !== "column" && Math.min(old.r, old.endR) >= removed
          ? { ...old, r: old.r - removed, endR: old.endR - removed }
          : old?.kind === "column" ? old : undefined,
      );
    }
  }, [table, rangeSelection, rowOffset]);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    if (!followEnd || !grid.current) return;
    setSelection(undefined);
    grid.current.scrollTop = grid.current.scrollHeight;
    setTop(grid.current.scrollTop);
  }, [followEnd, table]);
  function cellAt(element: Element | null) {
    const cell = element?.closest<HTMLTableCellElement>("[data-grid-row]");
    if (!cell || !grid.current?.contains(cell)) return;
    return { row: Number(cell.dataset.gridRow), column: Number(cell.dataset.gridColumn) };
  }
  function extendDrag() {
    const active = drag.current;
    const element = grid.current;
    if (!active || !element) return;
    const rect = element.getBoundingClientRect();
    const right = rect.left + element.clientWidth;
    const bottom = rect.top + element.clientHeight;
    const topEdge = rect.top + rowHeight;
    const dx = active.x < rect.left + 12 ? -12 : active.x > right - 12 ? 12 : 0;
    const dy = active.y < topEdge + 12 ? -16 : active.y > bottom - 12 ? 16 : 0;
    const oldTop = element.scrollTop, oldLeft = element.scrollLeft;
    element.scrollBy(dx, dy);
    const x = Math.max(rect.left + 1, Math.min(right - 1, active.x));
    const y = Math.max(topEdge + 1, Math.min(bottom - 1, active.y));
    const cell = cellAt(document.elementFromPoint(x, y));
    if (cell) select(cell.row, active.kind === "row" ? 0 : Math.max(0, cell.column), true, active.kind);
    if (oldTop !== element.scrollTop || oldLeft !== element.scrollLeft)
      dragFrame.current = requestAnimationFrame(extendDrag);
  }
  const first = Math.min(
      Math.max(0, table.rows.length - 1),
      Math.max(0, Math.floor(top / rowHeight) - 5),
    ),
    last = Math.min(table.rows.length, first + 60);
  return (
    <div
      ref={grid}
      data-grid-goto={goToColumns || undefined}
      className={rangeSelection ? "data-grid data-grid-range" : "data-grid"}
      tabIndex={0}
      aria-label={rangeSelection
        ? (onInspect ? "Bảng sự kiện" : "Bảng dữ liệu") + " · Kéo chọn vùng, Ctrl+C sao chép"
        : "Bảng dữ liệu · Chọn ô, Shift chọn vùng, Ctrl+C sao chép"}
      onWheel={onInspect}
      onPointerDown={(e) => {
        if (!rangeSelection || e.button !== 0 || (e.target as Element).closest("button")) return;
        onInspect?.();
        const cell = cellAt(e.target as Element);
        if (!cell) return;
        e.preventDefault();
        e.currentTarget.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture(e.pointerId);
        const kind = cell.column < 0 ? "row" : "cell";
        drag.current = {
          pointer: e.pointerId,
          kind,
          x: e.clientX,
          y: e.clientY,
          originX: e.clientX,
          originY: e.clientY,
          row: cell.row,
          column: cell.column,
          moved: false,
        };
        select(cell.row, Math.max(0, cell.column), e.shiftKey, kind);
        onRow?.(table.rows[cell.row]);
      }}
      onPointerMove={(e) => {
        const active = drag.current;
        if (active?.pointer !== e.pointerId) return;
        active.x = e.clientX;
        active.y = e.clientY;
        if (Math.abs(active.x - active.originX) > 4 || Math.abs(active.y - active.originY) > 4)
          active.moved = true;
        cancelAnimationFrame(dragFrame.current);
        extendDrag();
      }}
      onPointerUp={(e) => {
        const active = drag.current;
        if (active?.pointer !== e.pointerId || active.moved || active.kind !== "cell") return;
        const now = performance.now(), previous = lastClick.current;
        if (previous && previous.row === active.row && previous.column === active.column && now - previous.time <= 500) {
          lastClick.current = undefined;
          onCellDoubleClick?.(active.row, active.column, table.rows[active.row]);
        } else lastClick.current = { row: active.row, column: active.column, time: now };
      }}
      onLostPointerCapture={() => {
        drag.current = undefined;
        cancelAnimationFrame(dragFrame.current);
      }}
      onKeyDown={(e) => {
        if (goToColumns && table.columns.length && (e.ctrlKey || e.metaKey) &&
            !e.altKey && !e.shiftKey && e.key.toLowerCase() === "g" && columnQuery === undefined) {
          e.preventDefault();
          e.stopPropagation();
          setColumnQuery("");
          return;
        }
        onInspect?.();
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "c" &&
          selection
        ) {
          e.preventDefault();
          void copy();
        }
      }}
      onScroll={(e) => setTop(e.currentTarget.scrollTop)}
    >
      {selection && !rangeSelection && (
        <div className="grid-copy-menu">
          <Button onClick={() => void copy("cell")}>Sao chép ô / vùng</Button>
          <Button onClick={() => void copy("row")}>Sao chép dòng</Button>
          <Button onClick={() => void copy("column")}>Sao chép cột</Button>
          <span role="alert">{copyError}</span>
        </div>
      )}
      {rangeSelection && copyError && <span role="alert">{copyError}</span>}
      <table>
        <thead>
          <tr>
            <th style={frozenStyle(0, true)} className="row-number">
              {onSelectionChange ? (
                <button
                  className="grid-row-select"
                  aria-label="Chọn tất cả dòng trang"
                  aria-pressed={selectedRows?.length === table.rows.length}
                  onClick={() =>
                    onSelectionChange(
                      selectedRows?.length === table.rows.length
                        ? []
                        : table.rows.map((_, i) => i),
                    )
                  }
                >
                  #
                </button>
              ) : (
                "#"
              )}
            </th>
            {table.columns.map((c, i) => (
              <th
                key={i}
                style={frozenStyle(i + 1, true)}
                onContextMenu={freezeColumns ? event => {
                  event.preventDefault();
                  const menuHeight = frozenThrough >= 0 ? 100 : 56;
                  setFreezeMenu({
                    column: i,
                    x: Math.max(8, Math.min(event.clientX, innerWidth - 248)),
                    y: event.clientY + menuHeight + 8 > innerHeight
                      ? Math.max(8, event.clientY - menuHeight) : event.clientY + 4,
                  });
                } : undefined}
                tabIndex={0}
                aria-sort={actions?.column === i ? actions.descending ? "descending" : "ascending" : undefined}
                title={actions ? "Bấm để sắp xếp · Ctrl+C sao chép" : "Chọn cột · Ctrl+C sao chép"}
                onClick={(e) => { select(0, i, e.shiftKey, "column"); actions?.sort(i); }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.click();
                }}
                className={
                  selection?.kind === "column" && isSelected(0, i)
                    ? "grid-selected"
                    : undefined
                }
              >
                {c}{actions?.column === i && (actions.descending ? " ↓" : " ↑")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {first > 0 && (
            <tr style={{ height: first * rowHeight }} aria-hidden>
              <td colSpan={table.columns.length + 1} />
            </tr>
          )}
          {table.rows.slice(first, last).map((row, i) => (
            <tr
              key={first + i}
              className={rowClassName?.(row, first + i)}
              aria-selected={
                followEnd && first + i === table.rows.length - 1
                  ? true
                  : onSelectionChange
                  ? selectedRows?.includes(first + i)
                  : undefined
              }
              onDoubleClick={() => onRow?.(row)}
              onContextMenu={(event) => onRowContextMenu?.(first + i, event)}
              tabIndex={onRow ? 0 : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") onRow?.(row);
              }}
            >
              <td
                className="row-number"
                style={frozenStyle(0)}
                data-grid-row={rangeSelection ? first + i : undefined}
                data-grid-column={rangeSelection ? -1 : undefined}
                title="Chọn dòng · Ctrl+C sao chép"
                onClick={(e) => { if (!rangeSelection || onSelectionChange) select(first + i, 0, e.shiftKey, "row"); }}
              >
                {onSelectionChange ? (
                  <button
                    className="grid-row-select"
                    aria-label={`Chọn dòng ${first + i + 1}`}
                    aria-pressed={selectedRows?.includes(first + i)}
                    onClick={() =>
                      onSelectionChange(
                        selectedRows?.includes(first + i)
                          ? selectedRows.filter((n) => n !== first + i)
                          : [...(selectedRows ?? []), first + i],
                      )
                    }
                  >
                    {selectedRows?.includes(first + i) ? (
                      <Check size={12} />
                    ) : (
                      first + i + 1
                    )}
                  </button>
                ) : (
                  first + i + 1
                )}
              </td>
              {row.map((v, k) => (
                <td
                  key={k}
                  style={frozenStyle(k + 1)}
                  data-grid-row={rangeSelection ? first + i : undefined}
                  data-grid-column={rangeSelection ? k : undefined}
                  title={v ?? "NULL"}
                  tabIndex={0}
                  className={
                    isSelected(first + i, k) ? "grid-selected" : undefined
                  }
                  onClick={(e) => {
                    if (!rangeSelection) select(first + i, k, e.shiftKey);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onCellDoubleClick?.(first + i, k, row);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") select(first + i, k, e.shiftKey);
                  }}
                >
                  {v === null ? <span className="muted">NULL</span> : renderCell ? renderCell(table.columns[k], v) : v}
                </td>
              ))}
            </tr>
          ))}
          {last < table.rows.length && (
            <tr
              style={{ height: (table.rows.length - last) * rowHeight }}
              aria-hidden
            >
              <td colSpan={table.columns.length + 1} />
            </tr>
          )}
        </tbody>
      </table>
      {columnQuery !== undefined && <Modal title="Đi đến trường" onClose={closeColumnPicker}
        className="table-goto-modal">
        <form className="tool-body" onSubmit={event => { event.preventDefault(); goToColumn(); }}>
          <label>Tên trường
            <input autoFocus list={columnListId} placeholder="Nhập hoặc chọn trường…"
              value={columnQuery} onChange={event => setColumnQuery(event.target.value)} />
          </label>
          <datalist id={columnListId}>
            {matchingColumns.slice(0, 40).map((column, index) => <option key={index} value={column} />)}
          </datalist>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={closeColumnPicker}>Hủy</Button>
            <Button type="submit" variant="primary" disabled={chosenColumn === undefined}>Nhận</Button>
          </div>
        </form>
      </Modal>}
      {freezeMenu && createPortal(
        <div role="menu" className="table-action-menu result-freeze-menu" style={{ position: "fixed", left: freezeMenu.x, top: freezeMenu.y }}>
          <Button autoFocus role="menuitem" variant="ghost" onClick={() => {
            setFrozenThrough(freezeMenu.column);
            setFreezeMenu(undefined);
            grid.current?.focus({ preventScroll: true });
          }}>Khóa đến cột này</Button>
          {frozenThrough >= 0 && <Button role="menuitem" variant="ghost" onClick={() => {
            setFrozenThrough(-1);
            setFreezeMenu(undefined);
            grid.current?.focus({ preventScroll: true });
          }}>Bỏ khóa cột</Button>}
        </div>, window.document.body)}
      {table.rows.length === 0 && (
        <div className="empty">Không có dòng dữ liệu.</div>
      )}
    </div>
  );
}
