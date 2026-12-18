import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, LogIn, Puzzle, Settings2 } from "lucide-react";
import { request } from "../bridge";
import type { Project, Settings } from "../bridge";
import { Button, Modal } from "../ui";

type Preparation = {
  mode: "default";
  username: string;
  accountExists: boolean;
  hasSavedPassword: boolean;
  autoLoginSupported: boolean;
  adminDefault: boolean;
};
type LaunchResult = { autoLogin: boolean; username: string; accountCreated: boolean };
type CredentialInfo = { username: string; hasPassword: boolean; browser: string };

export function ProgramLauncher({ project, settings, run, onSettings: _onSettings, onStatus }: {
  project?: Project;
  settings: Settings;
  run: <T>(work: () => Promise<T>) => Promise<T | undefined>;
  onSettings: (settings: Settings) => void;
  onStatus: (message: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparation, setPreparation] = useState<Preparation>();
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [credentials, setCredentials] = useState({ username: "", password: "", browser: "default" });
  const [savedUser, setSavedUser] = useState("");
  const keepPassword = !!savedUser && savedUser.toLowerCase() === credentials.username.trim().toLowerCase();
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  async function openProgram() {
    setMenuOpen(false);
    await run(async () => {
      if (!project) throw new Error("Chọn dự án trước.");
      await request("project.program.openHost", { id: project.id });
      onStatus("Đã mở chương trình.");
    });
  }

  async function openWithDefaultUser() {
    setMenuOpen(false);
    if (!project) {
      await run(async () => { throw new Error("Chọn dự án trước."); });
      return;
    }
    setBusy(true);
    try {
      await run(async () => {
        const next = await request<Preparation>("project.program.prepare", { id: project.id, mode: "default" });
        if (!next.autoLoginSupported) {
          await request("project.program.launch", { id: project.id, mode: "default" });
          onStatus("Đã mở chương trình.");
          return;
        }
        if (next.hasSavedPassword) {
          const launched = await request<LaunchResult>("project.program.launch", {
            id: project.id, mode: "default", username: next.username, password: "",
            admin: settings.programUserAdminDefault ?? false,
          });
          onStatus(`Đã mở chương trình bằng tài khoản ${launched.username}. Chọn đơn vị trên màn hình đăng nhập nếu được yêu cầu.`);
          return;
        }
        setPreparation(next);
        setLoginForm({ username: next.username, password: "" });
      });
    } finally {
      setBusy(false);
    }
  }

  async function openCredentialSettings() {
    setMenuOpen(false);
    if (!project) {
      await run(async () => { throw new Error("Chọn dự án trước."); });
      return;
    }
    setBusy(true);
    try {
      await run(async () => {
        const info = await request<CredentialInfo>("project.program.credentials.read", { id: project.id, mode: "default" });
        setSavedUser(info.hasPassword ? info.username : "");
        setCredentials({ username: info.username, password: "", browser: info.browser || "default" });
        setCredentialsOpen(true);
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveCredentials() {
    if (!project) return;
    setBusy(true);
    try {
      await run(async () => {
        await request("project.program.credentials.save", {
          id: project.id, mode: "default", ...credentials,
        });
        setCredentialsOpen(false);
        setCredentials(value => ({ ...value, password: "" }));
        onStatus("Đã lưu tài khoản mặc định theo user Windows hiện tại.");
      });
    } finally {
      setBusy(false);
    }
  }

  async function launchLogin() {
    if (!project || !preparation) return;
    setBusy(true);
    try {
      const result = await run(() => request<LaunchResult>("project.program.launch", {
        id: project.id, mode: preparation.mode, username: loginForm.username,
        password: loginForm.password, admin: preparation.adminDefault,
      }));
      if (!result) return;
      setPreparation(undefined);
      setLoginForm({ username: "", password: "" });
      onStatus(result.accountCreated
        ? `Đã tạo tài khoản ${result.username} trong SYS và mở chương trình.`
        : `Đã mở chương trình bằng tài khoản ${result.username}. Chọn đơn vị trên màn hình đăng nhập nếu được yêu cầu.`);
    } finally {
      setBusy(false);
    }
  }

  async function installExtension() {
    setBusy(true);
    try {
      await run(async () => {
        await request("project.extension.install", { browser: credentialsOpen ? credentials.browser : undefined, id: project?.id });
        onStatus("Đã mở thư mục tiện ích LSCode.");
      });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="program-launcher" ref={root}>
      <Button variant="ghost" className="program-button" disabled={busy || !project}
        aria-label="Mở chương trình"
        title="Click trái để mở chương trình; click phải để chọn cách đăng nhập"
        onClick={() => void openProgram()}
        onContextMenu={event => { event.preventDefault(); setMenuOpen(value => !value); }}>
        <ArrowUpRight size={17} />
        <span>Mở chương trình</span>
      </Button>
      {menuOpen && <div className="program-menu" role="menu" onContextMenu={event => event.preventDefault()}>
        <button type="button" className="program-menu-item" role="menuitem" onClick={() => void openProgram()}>
          <ArrowUpRight size={16} />
          <span><strong>Mở chương trình</strong><small>Mở Web Host 2 của dự án</small></span>
        </button>
        <div className="program-menu-account">
          <button type="button" className="program-menu-item" role="menuitem" onClick={() => void openWithDefaultUser()}>
            <LogIn size={16} />
            <span><strong>Mở với user mặc định</strong><small>Điền tài khoản đã lưu và mở đăng nhập</small></span>
          </button>
          <button type="button" className="program-menu-settings" aria-label="Cài đặt user mặc định"
            title="Cài đặt user mặc định" onClick={() => void openCredentialSettings()}>
            <Settings2 size={16} />
          </button>
        </div>
      </div>}
    </div>

    {credentialsOpen && <Modal title="Cài đặt user mặc định" className="program-login-modal"
      onClose={() => { if (!busy) setCredentialsOpen(false); }}>
      <form onSubmit={event => { event.preventDefault(); void saveCredentials(); }}>
        <div className="form">
          <p className="program-login-note">Tài khoản được mã hóa theo người dùng Windows và lưu riêng cho từng dự án. Hãy cài tiện ích LSCode trong trình duyệt đã chọn để tự đăng nhập.</p>
          <label>Tên đăng nhập
            <input autoFocus required maxLength={30} value={credentials.username}
              onChange={event => setCredentials(value => ({ ...value, username: event.target.value }))} />
          </label>
          <label>Mật khẩu
            <input required={!keepPassword} placeholder={keepPassword ? "Để trống để giữ mật khẩu đã lưu" : ""}
              type="password" autoComplete="new-password" maxLength={256} value={credentials.password}
              onChange={event => setCredentials(value => ({ ...value, password: event.target.value }))} />
          </label>
          <label>Mở trên
            <select value={credentials.browser} onChange={event => setCredentials(value => ({ ...value, browser: event.target.value }))}>
              <option value="default">Trình duyệt mặc định của Windows</option>
              <option value="chrome">Google Chrome</option>
              <option value="edge">Microsoft Edge</option>
              <option value="firefox">Mozilla Firefox</option>
              <option value="brave">Brave</option>
              <option value="opera">Opera</option>
              <option value="coccoc">Cốc Cốc</option>
            </select>
          </label>
        </div>
        <div className="modal-footer">
          <Button type="button" disabled={busy} onClick={() => void installExtension()}><Puzzle size={14} /> Cài Extension</Button>
          <Button type="button" disabled={busy} onClick={() => setCredentialsOpen(false)}>Hủy</Button>
          <Button variant="primary" disabled={busy || !credentials.username.trim() || (!keepPassword && !credentials.password)}>
            {busy ? "Đang lưu…" : "Lưu"}
          </Button>
        </div>
      </form>
    </Modal>}

    {preparation && <Modal title={preparation.accountExists ? "Đăng nhập chương trình" : "Tạo tài khoản và đăng nhập"}
      className="program-login-modal" onClose={() => { if (!busy) setPreparation(undefined); }}>
      <form onSubmit={event => { event.preventDefault(); void launchLogin(); }}>
        <div className="form">
          <p className="program-login-note">Tiện ích LSCode sẽ điền tài khoản, chọn đơn vị đầu tiên và bấm Nhận. Hãy cài tiện ích trong trình duyệt đã chọn.</p>
          <label>Tên đăng nhập
            <input autoFocus required maxLength={30} value={loginForm.username}
              onChange={event => setLoginForm(value => ({ ...value, username: event.target.value }))} />
          </label>
          <label>Mật khẩu
            <input required type="password" autoComplete="new-password" maxLength={256} value={loginForm.password}
              onChange={event => setLoginForm(value => ({ ...value, password: event.target.value }))} />
          </label>
        </div>
        <div className="modal-footer">
          <Button type="button" disabled={busy} onClick={() => void installExtension()}><Puzzle size={14} /> Cài Extension</Button>
          <Button type="button" disabled={busy} onClick={() => setPreparation(undefined)}>Hủy</Button>
          <Button variant="primary" disabled={busy || !loginForm.username.trim() || !loginForm.password}>
            {busy ? "Đang xử lý…" : preparation.accountExists ? "Đăng nhập" : "Tạo và đăng nhập"}
          </Button>
        </div>
      </form>
    </Modal>}
  </>;
}
