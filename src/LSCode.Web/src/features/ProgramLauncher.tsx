import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Database, FolderOpen, Puzzle, UserRound } from "lucide-react";
import { request } from "../bridge";
import type { Project, Settings } from "../bridge";
import { Button, Modal } from "../ui";

type AccountMode = "default" | "sync";
type Preparation = {
  mode: AccountMode;
  username: string;
  accountExists: boolean;
  hasSavedPassword: boolean;
  autoLoginSupported: boolean;
  adminDefault: boolean;
  extensionPath: string;
};
type LaunchResult = { autoLogin: boolean; username: string; accountCreated: boolean };

export function ProgramLauncher({ project, settings, run, onSettings, onStatus }: {
  project?: Project;
  settings: Settings;
  run: <T>(work: () => Promise<T>) => Promise<T | undefined>;
  onSettings: (settings: Settings) => void;
  onStatus: (message: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparation, setPreparation] = useState<Preparation>();
  const [form, setForm] = useState({ username: "", password: "", admin: false });

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  async function choose(mode: AccountMode, forcePrompt = false) {
    setOpen(false);
    if (!project) {
      await run(async () => { throw new Error("Chọn dự án trước."); });
      return;
    }
    setBusy(true);
    try {
      await run(async () => {
        const next = await request<Preparation>("project.program.prepare", { id: project.id, mode });
        if (!next.autoLoginSupported) {
          await request("project.program.launch", { id: project.id, mode });
          onStatus("Đã mở chương trình.");
          return;
        }
        if (next.accountExists && next.hasSavedPassword && !forcePrompt) {
          const launched = await request<LaunchResult>("project.program.launch", { id: project.id, mode });
          onStatus(`Đã mở chương trình bằng tài khoản ${launched.username}.`);
          return;
        }
        setPreparation(next);
        setForm({ username: next.username, password: "", admin: next.adminDefault });
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveAdminDefault(value: boolean) {
    const next = { ...settings, programUserAdminDefault: value };
    await run(async () => {
      await request("settings.save", { settings: next });
      onSettings(next);
      onStatus(value ? "Đã mặc định tạo tài khoản chương trình với quyền Admin." : "Đã mặc định tạo tài khoản chương trình không có quyền Admin.");
    });
  }

  async function launch() {
    if (!project || !preparation) return;
    setBusy(true);
    try {
      const result = await run(() => request<LaunchResult>("project.program.launch", {
        id: project.id,
        mode: preparation.mode,
        username: form.username,
        password: form.password,
        admin: form.admin,
      }));
      if (!result) return;
      setPreparation(undefined);
      setForm({ username: "", password: "", admin: false });
      onStatus(result.accountCreated
        ? `Đã tạo tài khoản ${result.username} trong SYS và mở chương trình.`
        : `Đã mở chương trình bằng tài khoản ${result.username}.`);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="program-launcher" ref={root}>
      <Button variant="ghost" className="program-button" disabled={busy}
        aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        <ArrowUpRight size={17} />
        Mở chương trình
      </Button>
      {open && <div className="program-menu" role="menu">
        <button type="button" role="menuitem" onClick={() => void choose("default")}>
          <UserRound size={16} /><span><strong>Tài khoản mặc định</strong><small>Tài khoản riêng đã lưu cho dự án</small></span>
        </button>
        <button type="button" role="menuitem" onClick={() => void choose("sync")}>
          <Database size={16} /><span><strong>Tài khoản người dùng đồng bộ</strong><small>{settings.standardCatalogUser?.trim() || "Chưa đồng bộ người dùng"}</small></span>
        </button>
        <button type="button" role="menuitemcheckbox" aria-checked={settings.programUserAdminDefault ?? false}
          onClick={() => void saveAdminDefault(!(settings.programUserAdminDefault ?? false))}>
          <span className="program-menu-check">{settings.programUserAdminDefault && <Check size={14} />}</span>
          <span><strong>Mặc định tạo là Admin</strong><small>Chỉ áp dụng khi tài khoản chưa có trong SYS</small></span>
        </button>
        <div className="program-menu-separator" />
        <button type="button" role="menuitem" onClick={() => void choose("default", true)}>
          <UserRound size={16} /><span><strong>Đổi tài khoản mặc định…</strong><small>Nhập lại tên đăng nhập và mật khẩu</small></span>
        </button>
        <button type="button" role="menuitem" onClick={() => {
          setOpen(false);
          void run(async () => {
            await request("project.extension.open");
            onStatus("Đã mở gói LS - Tiện ích. Chọn Chromium cho Chrome/Edge hoặc Firefox cho Firefox.");
          });
        }}>
          <Puzzle size={16} /><span><strong>Mở thư mục LS - Tiện ích</strong><small>Cài cho Chrome, Edge hoặc Firefox</small></span><FolderOpen size={14} />
        </button>
      </div>}
    </div>

    {preparation && <Modal title={preparation.accountExists ? "Đăng nhập chương trình" : "Tạo tài khoản và đăng nhập"}
      className="program-login-modal" onClose={() => { if (!busy) setPreparation(undefined); }}>
      <form onSubmit={event => { event.preventDefault(); void launch(); }}>
        <div className="form">
          <p className="program-login-note">{preparation.accountExists
            ? "Tài khoản đã có trong SYS. Nhập mật khẩu để LSCode mở và đăng nhập chương trình."
            : preparation.username
              ? "Tài khoản chưa có trong SYS. LSCode sẽ tạo đồng bộ qua userinfo và userinfo2."
              : "Nhập tài khoản mặc định. Nếu chưa có trong SYS, LSCode sẽ tạo đồng bộ qua userinfo và userinfo2."}</p>
          <label>Tên đăng nhập
            <input autoFocus={preparation.mode === "default"} required maxLength={30}
              readOnly={preparation.mode === "sync"}
              value={form.username} onChange={event => setForm(value => ({ ...value, username: event.target.value }))} />
          </label>
          <label>Mật khẩu
            <input autoFocus={preparation.mode === "sync" || !!preparation.username} required type="password"
              autoComplete="new-password" maxLength={256}
              value={form.password} onChange={event => setForm(value => ({ ...value, password: event.target.value }))} />
          </label>
          {!preparation.accountExists && <label className="checkbox">
            <input type="checkbox" checked={form.admin}
              onChange={event => setForm(value => ({ ...value, admin: event.target.checked }))} />
            Tạo tài khoản với quyền Admin
          </label>}
          <p className="muted">Mật khẩu được mã hóa theo tài khoản Windows và không ghi vào URL hoặc settings.json.</p>
        </div>
        <div className="modal-footer">
          <Button type="button" disabled={busy} onClick={() => setPreparation(undefined)}>Hủy</Button>
          <Button variant="primary" disabled={busy || !form.username.trim() || !form.password}>
            {busy ? "Đang xử lý…" : preparation.accountExists ? "Đăng nhập" : "Tạo và đăng nhập"}
          </Button>
        </div>
      </form>
    </Modal>}
  </>;
}
