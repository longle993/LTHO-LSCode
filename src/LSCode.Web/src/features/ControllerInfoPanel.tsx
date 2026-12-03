import { BadgeInfo, Database, KeyRound, ListOrdered, PanelTopClose, Table2 } from "lucide-react";
import { IconButton } from "../ui";

export type ControllerSourceInfo = {
  kind: string;
  type: string;
  table: string;
  key: string;
  order: string;
  procedures: string[];
};

export function ControllerInfoPanel({ info, menuType, onCopy, onCollapse }: {
  info: ControllerSourceInfo;
  menuType?: string;
  onCopy: (value: string) => void;
  onCollapse: () => void;
}) {
  const fields = [
    { label: "Bảng", value: info.table, icon: <Table2 size={14} /> },
    { label: "Khóa", value: info.key, icon: <KeyRound size={14} /> },
    { label: "Sắp xếp", value: info.order, icon: <ListOrdered size={14} /> },
  ].filter(field => field.value);
  const category = menuType?.toUpperCase() === "D" ? "Danh mục"
    : menuType?.toUpperCase() === "V" ? "Chứng từ"
      : menuType !== undefined ? "Báo cáo" : "";
  const kind = [info.kind, category].filter(Boolean).join(" · ");
  const showProcedures = !/^[DV]$/i.test(menuType ?? "");
  const procedures = showProcedures ? info.procedures : [];
  return <section className="controller-info-panel" aria-label="Thông tin source">
    <header>
      <span><BadgeInfo size={15} /><strong>Thông tin source</strong></span>
      {kind && <small>{kind}</small>}
    </header>
    <div className="controller-info-items">
      {fields.map(field => <button key={field.label} type="button" onClick={() => onCopy(field.value)}
        title={`Sao chép ${field.label.toLowerCase()}: ${field.value}`}>
        {field.icon}<span><small>{field.label}</small><b>{field.value}</b></span>
      </button>)}
      {procedures.map(procedure => <button key={procedure} type="button" onClick={() => onCopy(procedure)}
        title={`Sao chép store ${procedure}`}>
        <Database size={14} /><span><small>Store</small><b>{procedure}</b></span>
      </button>)}
      {fields.length === 0 && procedures.length === 0 &&
        <span className="controller-info-empty">Chưa nhận diện được bảng, khóa, sắp xếp{showProcedures ? " hoặc store" : ""}.</span>}
    </div>
    <IconButton label="Thu nhỏ thông tin source" onClick={onCollapse}><PanelTopClose size={16} /></IconButton>
  </section>;
}
