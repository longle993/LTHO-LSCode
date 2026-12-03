import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button, Modal } from "../ui";

type SectionItem = { label: string; detail: string; offset: number };
type SectionGroup = SectionItem & { items: SectionItem[] };
let lastJump: { tag: string; detail: string } | undefined;

function xmlSections(text: string): SectionGroup[] {
  const tags = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<\?[\s\S]*?(?:\?>|$)|<!ENTITY\s+(?:%\s+)?([\w:.-]+)(?:[^>"']|"[^"]*"|'[^']*')*>|<(\/?)([\w:.-]+)(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  const knownGroup = /^(?:variable|forms|fields|views|scripts?|response|template|queries|query|commands?|processing|css|toolbar|mail|sms)$/i;
  const groups: SectionGroup[] = [];
  const stack: { group?: number; label: string; offset: number; end: number }[] = [];
  const fieldMarkers = new Map<number, { first?: SectionItem; last?: SectionItem }>();
  const marker = (label: string, offset: number): SectionItem => ({ label, offset, detail: "" });
  for (const tag of text.matchAll(tags)) {
    if (tag[1]) {
      let entities = groups.find(item => item.label === "ENTITY");
      if (!entities) {
        entities = { ...marker("ENTITY", tag.index), items: [] };
        groups.push(entities);
      }
      entities.items.push(marker(tag[1], tag.index));
      continue;
    }
    if (!tag[3]) continue;
    const label = (tag[3].split(":").at(-1) ?? tag[3]).toLowerCase();
    if (tag[2]) {
      let index = stack.length - 1;
      while (index >= 0 && stack[index].label !== label) index--;
      if (index < 0) continue;
      const entry = stack[index];
      stack.length = index;
      const section = entry.group === undefined ? undefined : groups[entry.group];
      if (label === "view" && section?.label === "views" && immediateViewName(section)) {
        section.items.push(marker(immediateViewName(section) + " - End", tag.index));
      }
      if (section?.offset !== entry.offset) continue;
      if (label === "fields") {
        const fields = fieldMarkers.get(entry.group!);
        section.items = [fields?.first, fields?.last]
          .filter((item): item is SectionItem => item !== undefined);
      }
      if (/^(?:variable|scripts|template|query|processing|css|toolbar)$/.test(label))
        section.items = [marker("Start", entry.offset), marker("End", tag.index)];
      if (label === "script") {
        const body = text.slice(entry.end, tag.index);
        const functions = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\bfunction\s*\*?\s+([$\p{L}_][$\p{L}\p{N}_]*)\s*\(/gu;
        for (const fn of body.matchAll(functions)) {
          if (fn[1]) section.items.push(marker(fn[1], entry.end + fn.index));
        }
        if (!section.items.length)
          section.items = [marker("Start", entry.offset), marker("End", tag.index)];
      }
      continue;
    }
    const detail = /\s(?:name|id|key|controller|event)\s*=\s*["']([^"']+)["']/i.exec(tag[0])?.[1] ?? "";
    const selfClosing = tag[0].endsWith("/>");
    const parentGroup = [...stack].reverse().find((entry) => entry.group !== undefined)?.group;
    const parentLabel = parentGroup === undefined ? undefined : groups[parentGroup]?.label;
    const immediateParent = stack.at(-1)?.label;
    let group = parentGroup;
    const sectionLabel = label === "commands" ? "command" : label;
    if (label === "command" || label === "commands") {
      if (groups[parentGroup ?? -1]?.label !== "command") {
        group = groups.findIndex((item) => item.label === "command");
        if (group < 0) group = groups.push({ label: "command", detail: "", offset: tag.index, items: [] }) - 1;
      }
      if (label === "command" && detail && group !== undefined) groups[group].items.push(marker(detail, tag.index));
    } else if (parentLabel === "fields") {
      if (label === "field" && immediateParent === "fields") {
        const fields = fieldMarkers.get(parentGroup!) ?? {};
        fields.first ??= marker("Start", tag.index);
        fields.last = marker("End Fields", tag.index);
        fieldMarkers.set(parentGroup!, fields);
      }
    } else if (parentLabel === "views") {
      if (label === "view" && immediateParent === "views")
        groups[parentGroup!].items.push(marker(`${detail || "view"} - Start`, tag.index));
    } else if (parentLabel === "queries" && label === "query" && immediateParent === "queries") {
      groups[parentGroup!].items.push(marker(detail || "query", tag.index));
    } else if (parentLabel === "command" || parentLabel === "script") {
      // Nội dung XML/SQL bên trong command và script không phải mục điều hướng.
    } else if (stack.length === 1 || knownGroup.test(label)) {
      group = groups.push({ label: sectionLabel, detail, offset: tag.index, items: [] }) - 1;
    } else if (label !== "items" && label !== "text" && parentGroup !== undefined && (detail || stack.length <= 3)) {
      groups[parentGroup].items.push({ label, detail, offset: tag.index });
    }
    if (!selfClosing) stack.push({ group, label, offset: tag.index, end: tag.index + tag[0].length });
  }
  const order: Record<string, number> = { fields: -10, views: -5, processing: 50, css: 98, toolbar: 99, ENTITY: 100 };
  const rank = (label: string) => order[label] ?? 0;
  return groups.sort((left, right) => rank(left.label) - rank(right.label) || left.offset - right.offset);
}

function immediateViewName(section: SectionGroup) {
  return section.items.at(-1)?.label.match(/^(.*) - Start$/)?.[1];
}

export function FileSections({ text, name, onJump, onClose }: {
  text: string;
  name: string;
  onJump: (offset: number) => void;
  onClose: () => void;
}) {
  const groups = useMemo(() => {
    if (/\.(xml|f|ent|config|xaml|aspx|html?)$/i.test(name)) return xmlSections(text);
    const headings = /^\s*(?:#region\s+(.+)|#{1,6}\s+(.+)|((?:CREATE(?:\s+OR\s+ALTER)?|ALTER)\s+(?:PROCEDURE|PROC|FUNCTION|VIEW|TRIGGER|TABLE)\s+[^\r\n]+))/gim;
    return [...text.matchAll(headings)].map((match) => ({
      label: (match[1] ?? match[2] ?? match[3]).trim(), detail: "", offset: match.index, items: [],
    }));
  }, [name, text]);
  const [selected, setSelected] = useState(() => Math.max(0, groups.findIndex(item => item.label === lastJump?.tag)));
  const group = groups[selected];
  const details = group?.items.length ? group.items : group ? [{ ...group, label: "Start" }] : [];
  const [detail, setDetail] = useState(() => Math.max(0, details.findIndex(item => item.label === lastJump?.detail)));
  const tagPane = useRef<HTMLDivElement>(null);
  const detailPane = useRef<HTMLDivElement>(null);
  useEffect(() => { tagPane.current?.focus(); }, []);
  function chooseTag(index: number) {
    if (index === selected) return;
    setSelected(index);
    setDetail(0);
  }
  function jump(index: number, item = details[index]) {
    if (!item || !group) return;
    lastJump = { tag: group.label, detail: item.label };
    onJump(item.offset);
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>, inDetail: boolean) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const items = inDetail ? details : groups;
    const index = inDetail ? detail : selected;
    const select = inDetail ? setDetail : chooseTag;
    const pane = inDetail ? detailPane : tagPane;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      (event.key === "ArrowLeft" ? tagPane : detailPane).current?.focus();
    } else if (event.key === "Enter") {
      jump(detail);
    } else if (items.length && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      const next = Math.max(0, Math.min(items.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
      select(next);
      pane.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (/^\p{L}$/u.test(event.key)) {
      const initial = event.key.toLocaleLowerCase();
      const next = items.findIndex((_, shift) => items[(index + shift + 1) % items.length].label.toLocaleLowerCase().startsWith(initial));
      if (next >= 0) {
        const match = (index + next + 1) % items.length;
        select(match);
        pane.current?.children[match]?.scrollIntoView({ block: "nearest" });
      }
    } else return;
    event.preventDefault();
  }
  return (
    <Modal title="Go to" onClose={onClose}>
      <div className="tool-body">
        <div className="file-section-browser">
          <div className="file-section-heading">TAG</div>
          <div className="file-section-heading">DETAIL</div>
          <div ref={tagPane} tabIndex={0} onKeyDown={event => navigate(event, false)}
            className="file-section-groups" role="listbox" aria-label="Tag"
            aria-activedescendant={group ? `goto-tag-${selected}` : undefined}>
            {groups.map((item, index) => <Button key={item.offset} id={`goto-tag-${index}`} tabIndex={-1} variant="ghost" role="option"
              className={`file-section-tag file-section-tag-${item.label}`}
              aria-selected={index === selected} onClick={() => { chooseTag(index); tagPane.current?.focus(); }}
              onDoubleClick={() => jump(detail, item)}>
              <span>{item.label}</span>{item.detail && <small>{item.detail}</small>}
            </Button>)}
          </div>
          <div ref={detailPane} tabIndex={0} onKeyDown={event => navigate(event, true)}
            className="file-section-items" data-section={group?.label} role="listbox" aria-label="Detail"
            aria-activedescendant={details.length ? `goto-detail-${detail}` : undefined}>
            {details.map((item, index) => <Button key={`${item.offset}-${index}`} id={`goto-detail-${index}`}
              tabIndex={-1} variant="ghost" role="option" aria-selected={index === detail}
              onClick={() => { setDetail(index); detailPane.current?.focus(); }} onDoubleClick={() => jump(index)}>
              <span>{item.label}</span>{item.detail && <small>{item.detail}</small>}
            </Button>)}
          </div>
        </div>
        {!groups.length && <p className="muted">Không tìm thấy phần phù hợp.</p>}
      </div>
    </Modal>
  );
}
