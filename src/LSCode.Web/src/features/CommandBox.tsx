import { useState } from "react";
import { Button, Modal } from "../ui";

const commands = [
  { code: "@@", title: "QLYC", detail: "Quản lý yêu cầu và đầu mục", mode: "requests" },
  { code: "@L", title: "Xem lỗi", detail: "Tra cứu theo lập trình viên, tester và khoảng ngày", mode: "errors" },
  { code: "@T", title: "Thống kê", detail: "Tổng hợp yêu cầu và số lượng theo năm", mode: "statistics" },
] as const;

export function CommandBox({ onClose, onOpenRequestTracking }: {
  onClose: () => void;
  onOpenRequestTracking: (mode: typeof commands[number]['mode']) => void;
}) {
  const [value, setValue] = useState("");
  const normalized = value.trim().toUpperCase();
  const selected = commands.find(item => item.code === normalized || item.title.toUpperCase() === normalized);
  return (
    <Modal title="Lệnh" onClose={onClose} className="command-box-modal">
      <form className="command-box" onSubmit={(event) => { event.preventDefault(); if (selected) onOpenRequestTracking(selected.mode); }}>
        <label htmlFor="quick-command">Nhập lệnh</label>
        <input id="quick-command" autoFocus value={value} placeholder="Nhập mã hoặc tên lệnh"
          onChange={(event) => setValue(event.target.value)} />
        {commands.map(item => <button type="button" key={item.code} className="command-suggestion"
          aria-selected={selected === item} onClick={() => onOpenRequestTracking(item.mode)}>
          <code>{item.code}</code>
          <span><strong>{item.title}</strong><small>{item.detail}</small></span>
        </button>)}
        {normalized && !selected && <p className="muted">Không tìm thấy lệnh phù hợp.</p>}
        <div className="modal-footer">
          <Button type="button" onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" disabled={!selected}>Mở</Button>
        </div>
      </form>
    </Modal>
  );
}
