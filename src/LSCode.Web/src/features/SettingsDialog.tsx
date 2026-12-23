import { useEffect, useId, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Check, Code2, Download, Keyboard, Palette, PanelLeft, RefreshCw, Search, Wrench } from "lucide-react";
import { Button, ConfirmDialog, IconButton, Modal, Select } from "../ui";
import { request } from "../bridge";
import type { Settings } from "../bridge";
import { keyboardGesture, settingsSections, shortcutGroupFor, shortcutGroups, type SettingsSection } from "../commands";
import { useTask } from "./useTask";
import { buttonRoles, buttonThemeStyle, colorParts, isButtonColor, luminance, themeLabel, themes, type ButtonRole } from "../buttonTheme";

const sections = [
  { id: "general", label: settingsSections.general, icon: Palette },
  { id: "editor", label: settingsSections.editor, icon: Code2 },
  { id: "activity", label: settingsSections.activity, icon: PanelLeft },
  { id: "shortcuts", label: settingsSections.shortcuts, icon: Keyboard },
  { id: "tools", label: settingsSections.tools, icon: Wrench },
  { id: "update", label: settingsSections.update, icon: Download },
] as const;
type Section = typeof sections[number]["id"];
const settingsThemeLabels = { Light: "Sáng", Dark: "Tối", "High Contrast": "Tương phản cao", Christmas: "Giáng sinh" };

const roleNames = { primary: "Primary", secondary: "Secondary", ghost: "Tertiary / Ghost", destructive: "Destructive", icon: "Icon Button" };
const partNames = { background: "Nền", foreground: "Chữ / icon", border: "Viền" };
const christmasSurface = "#f1faff";

function defaultColors(theme: string, accent: string | null | undefined, role: ButtonRole) {
  const light = theme === "Light";
  const high = theme === "High Contrast";
  const christmas = theme === "Christmas";
  const surface = light ? "#ffffff" : high ? "#000000" : christmas ? christmasSurface : "#1e2025";
  const foreground = light ? "#2c2c2c" : high ? "#ffffff" : christmas ? "#102b48" : "#e5e5e7";
  const primary = isButtonColor(accent) ? accent : light ? "#2563a6" : high ? "#ffff00" : christmas ? "#075585" : "#88b9ef";
  return {
    background: role === "primary" ? primary
      : role === "destructive" ? light ? "#fef2f2" : high ? "#330000" : christmas ? "#ffe6ed" : "#3b2229"
      : christmas && role === "secondary" ? "#d1ebfb" : surface,
    foreground: role === "primary" ? luminance(primary) > .179 ? "#000000" : "#ffffff"
      : role === "destructive" ? light ? "#c10007" : high ? "#ffb6b6" : christmas ? "#a51b41" : "#ff9aa4"
      : role === "ghost" ? light ? "#707070" : high ? "#dddddd" : christmas ? "#355978" : "#a3a5ac" : foreground,
    border: light ? "#e0e0e5" : high ? "#ffffff" : christmas ? "#648ca9" : "#3d4049",
  };
}
export function SettingsDialog({
  settings,
  commands,
  onSave,
  onClose,
  onInstallUpdate,
  beforeWindowClose,
  initialSection = "general",
}: {
  settings: Settings;
  commands: string[][];
  onSave: (s: Settings) => Promise<void>;
  onClose: () => void;
  onInstallUpdate: (token?: string) => Promise<void>;
  beforeWindowClose: MutableRefObject<(() => Promise<boolean>) | undefined>;
  initialSection?: SettingsSection;
}) {
  const [initial] = useState(() => settings);
  const [draft, setDraft] = useState(initial);
  const [section, setSection] = useState<Section>(initialSection);
  const [shortcutQuery, setShortcutQuery] = useState("");
  const [confirmation, setConfirmation] = useState<"close" | "update" | "window" | null>(null);
  const windowCloseDecision = useRef<(approved: boolean) => void>();
  const [saving, setSaving] = useState(false);
  const content = useRef<HTMLElement>(null);
  const sectionTitle = useId();
  const dirty = draft !== initial && JSON.stringify(draft) !== JSON.stringify(initial);
  useEffect(() => { content.current?.scrollTo({ top: 0 }); }, [section]);
  const task = useTask();
  const [update, setUpdate] = useState<{ currentVersion: string; currentBuild?: number;
    availableVersion?: string | null; availableBuild?: number | null }>();
  const [updateStatus, setUpdateStatus] = useState<"idle" | "checking" | "latest" | "available" | "preparing" | "closing" | "error">("idle");
  const [cancellingUpdate, setCancellingUpdate] = useState(false);
  const cancelRequested = useRef(false);
  const [updateError, setUpdateError] = useState("");
  const [staging, setStaging] = useState(false);
  const [updateLater, setUpdateLater] = useState(false);
  useEffect(() => {
    let active = true;
    void request<{ currentVersion: string; currentBuild?: number; staging?: boolean }>("update.info").then(info => {
      if (active) setStaging(!!info.staging);
      if (active) setUpdate(previous => previous ?? info);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  async function checkUpdate() {
    setUpdateStatus("checking");
    try {
      const info = await request<NonNullable<typeof update>>("update.check");
      setUpdate(info);
      setUpdateStatus(info.availableVersion ? "available" : "latest");
    } catch (error) {
      setUpdateError(String(error));
      setUpdateStatus("error");
    }
  }
  async function installUpdate() {
    setUpdateStatus("preparing");
    try {
      const { token } = await request<{ token: string }>("update.prepare");
      if (cancelRequested.current) return;
      setUpdateStatus("closing");
      await onInstallUpdate(token);
      setUpdateStatus("available");
    } catch (error) {
      setUpdateError(String(error));
      setUpdateStatus("error");
    }
  }
  const updateBusy = cancellingUpdate || ["checking", "preparing", "closing"].includes(updateStatus);
  useEffect(() => {
    beforeWindowClose.current = async () => {
      if (saving || updateBusy || confirmation || windowCloseDecision.current) return false;
      if (!dirty) return true;
      return new Promise<boolean>(resolve => {
        windowCloseDecision.current = resolve;
        setConfirmation("window");
      });
    };
    return () => { beforeWindowClose.current = undefined; };
  }, [beforeWindowClose, confirmation, dirty, saving, updateBusy]);
  useEffect(() => () => { windowCloseDecision.current?.(false); }, []);
  function resolveWindowClose(approved: boolean) {
    const resolve = windowCloseDecision.current;
    windowCloseDecision.current = undefined;
    resolve?.(approved);
  }
  function closeSettings() {
    if (saving || cancelRequested.current || updateStatus === "closing") return;
    if (dirty) setConfirmation("close");
    else discardAndClose();
  }
  function discardAndClose() {
    if (updateStatus === "preparing" || updateStatus === "checking") {
      cancelRequested.current = true;
      setCancellingUpdate(true);
      void request("update.cancel").catch(() => {}).finally(onClose);
    } else {
      onClose();
    }
  }
  const palette = draft.buttonColors?.[draft.theme] ?? {};
  const invalidRoles = Object.entries(draft.buttonColors ?? {}).flatMap(([theme, colors]) =>
    buttonRoles.flatMap(role => {
      const setting = colors[role];
      if (!setting?.background && !setting?.foreground) return [];
      const defaults = defaultColors(theme, draft.accentColor, role);
      const backgrounds = [setting.background ?? defaults.background];
      if (theme === "Christmas" && role === "secondary" && !setting.background)
        backgrounds.push(christmasSurface);
      const foreground = luminance(setting.foreground ?? defaults.foreground);
      const invalid = backgrounds.some(color => {
        const background = luminance(color);
        const ratio = (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
        return ratio < (role === "icon" ? 3 : 4.5);
      });
      return invalid ? [`${themeLabel(theme)} · ${roleNames[role]}`] : [];
    }));
  function updatePalette(next: typeof palette) {
    setDraft(current => ({ ...current, buttonColors: { ...current.buttonColors, [current.theme]: next } }));
  }
  const previewPrimary = defaultColors(draft.theme, draft.accentColor, "primary");
  const groupedShortcuts = useMemo(() => {
    const query = shortcutQuery.trim().toLocaleLowerCase();
    return shortcutGroups.map(group => ({
      ...group,
      commands: commands.filter(([id, label, key]) =>
        shortcutGroupFor(id) === group.id &&
        (!query || `${label} ${id} ${key}`.toLocaleLowerCase().includes(query))),
    })).filter(group => group.commands.length);
  }, [commands, shortcutQuery]);
  function validate() {
    const used = new Map<string, string>();
    for (const [id, label, key] of commands) {
      for (const gesture of draft.shortcuts[id] ?? [key]) {
        if (!gesture) continue;
        const normalized = gesture.toUpperCase();
        if (used.has(normalized)) {
          setSection("shortcuts");
          throw new Error(
            `Phím ${gesture} trùng giữa ${label} và ${used.get(normalized)}.`,
          );
        }
        used.set(normalized, label);
      }
    }
  }
  return (
    <Modal title="Cài đặt không gian làm việc" onClose={closeSettings} wide className="settings-modal"
      initialFocus=".settings-nav [aria-current='page'], .settings-compact select" returnFocusTo='button[aria-label="Cài đặt"]'>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Nhóm cài đặt">
          {sections.map(({ id, label, icon: Icon }) => (
            <Button key={id} type="button" variant="ghost" aria-current={section === id ? "page" : undefined}
              onClick={() => setSection(id)}><Icon size={17} aria-hidden="true" />{label}</Button>
          ))}
        </nav>
        <label className="settings-compact">
          Nhóm cài đặt
          <select value={section} onChange={event => {
            const selected = sections.find(item => item.id === event.target.value);
            if (selected) setSection(selected.id);
          }}>
            {sections.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <section ref={content} className="settings-content" aria-labelledby={sectionTitle}>
          <header className="settings-section-heading">
            <h3 id={sectionTitle}>{sections.find(item => item.id === section)?.label}</h3>
          </header>
          <fieldset className="settings-fields" disabled={saving}>
            {section === "general" && (
              <div className="form">
                <fieldset className="settings-themes">
                  <legend>Chủ đề</legend>
                  <div className="settings-theme-grid">
                    {themes.map(theme => (
                      <label className="settings-theme-card" key={theme}>
                        <input className="settings-theme-radio" type="radio" name="settings-theme" value={theme}
                          checked={theme === draft.theme} onChange={() => setDraft(current => ({ ...current, theme }))} />
                        <span className="settings-theme-card-body">
                          <span className="settings-theme-preview" data-theme={theme} aria-hidden="true"
                            style={isButtonColor(draft.accentColor) ? { "--primary": draft.accentColor } as React.CSSProperties : undefined}>
                            <span className="settings-preview-title">
                              <span className="settings-preview-brand" /> LSCode
                            </span>
                            <span className="settings-preview-workbench">
                              <span className="settings-preview-tree"><span /><span /><span /></span>
                              <span className="settings-preview-editor">
                                <span className="settings-preview-tab">Mẫu.xml</span>
                                <span className="settings-preview-code">&lt;view&gt;<br />&nbsp; &lt;fields /&gt;<br />&lt;/view&gt;</span>
                              </span>
                            </span>
                            <span className="settings-preview-status" />
                          </span>
                          <span className="settings-theme-label">{settingsThemeLabels[theme]}
                            {theme === draft.theme && <Check size={16} aria-hidden="true" />}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="settings-option-row">
                  <span>Hiệu ứng hạt</span>
                  <input type="checkbox" checked={draft.particleEffectsEnabled ?? true}
                    onChange={(event) => setDraft({ ...draft, particleEffectsEnabled: event.target.checked })} />
                </label>
                <div className="settings-option-row">
                  <label>
                    Màu nhấn
                    <input type="color" aria-label="Màu nhấn" value={previewPrimary.background}
                      onChange={(event) => setDraft({ ...draft, accentColor: event.target.value })} />
                  </label>
                  <Button type="button" variant="ghost" disabled={!draft.accentColor}
                    onClick={() => setDraft({ ...draft, accentColor: null })}>Màu mặc định</Button>
                </div>
                <details className="button-theme-disclosure">
                  <summary>Màu nút tùy chỉnh</summary>
                  <div className="button-theme-settings">
                    {buttonRoles.map(role => <div className="button-theme-row" key={role}>
                      <strong>{roleNames[role]}</strong>
                      {colorParts.map(part => <label key={part}>{partNames[part]}
                        <input type="color" aria-label={`${roleNames[role]} · ${partNames[part]}`}
                          value={palette[role]?.[part] ?? defaultColors(draft.theme, draft.accentColor, role)[part]}
                          onChange={event => updatePalette({ ...palette, [role]: { ...palette[role], [part]: event.target.value } })} />
                        <Button type="button" variant="ghost" disabled={!palette[role]?.[part]} onClick={() => {
                          const colors = { ...palette[role] };
                          delete colors[part];
                          updatePalette({ ...palette, [role]: colors });
                        }}>Mặc định</Button>
                      </label>)}
                      <Button type="button" disabled={!Object.keys(palette[role] ?? {}).length} onClick={() => {
                        const next = { ...palette };
                        delete next[role];
                        updatePalette(next);
                      }}>Đặt lại loại</Button>
                    </div>)}
                    <div><Button type="button" onClick={() => updatePalette({})}>Đặt lại màu của theme</Button></div>
                    <div className="button-theme-preview" data-theme={draft.theme} aria-label="Xem trước màu nút"
                      style={{ ...buttonThemeStyle(palette, true), "--primary": previewPrimary.background, "--primary-foreground": previewPrimary.foreground } as React.CSSProperties}>
                      <Button type="button" variant="primary">Lưu</Button>
                      <Button type="button" variant={draft.theme === "Christmas" ? "secondary" : "outline"}>Xem trước</Button>
                      <Button type="button" variant="ghost">Quay lại</Button>
                      <Button type="button" variant="destructive">Xóa</Button>
                      <IconButton type="button" label="Tải lại mẫu"><RefreshCw size={15} /></IconButton>
                      <Button type="button" variant="primary" disabled>Đang xử lý</Button>
                    </div>
                  </div>
                </details>
              </div>
            )}
            {section === "editor" && (
              <div className="form">
                <label>
                  Cỡ chữ Không gian dự án
                  <Select label="Cỡ chữ Không gian dự án" value={String(draft.explorerFontSize ?? 12)}
                    options={Array.from({ length: 9 }, (_, index) => ({ value: String(index + 11), label: (index + 11) + " px" }))}
                    onChange={(value) => setDraft({ ...draft, explorerFontSize: Number(value) })} />
                </label>
                <label>
                  Cỡ chữ editor
                  <Select label="Cỡ chữ editor" value={String(draft.editorFontSize ?? 14)}
                    options={Array.from({ length: 15 }, (_, index) => ({ value: String(index + 10), label: (index + 10) + " px" }))}
                    onChange={(value) => setDraft({ ...draft, editorFontSize: Number(value) })} />
                </label>
                <label>
                  Tốc độ cuộn chuột
                  <Select label="Tốc độ cuộn chuột" value={String(draft.editorMouseWheelScrollSensitivity ?? 1)}
                    options={[0.5, 1, 1.5, 2, 3].map(speed => ({
                      value: String(speed), label: speed === 1 ? "1× (Mặc định)" : String(speed).replace(".", ",") + "×",
                    }))}
                    onChange={(value) => setDraft({ ...draft, editorMouseWheelScrollSensitivity: Number(value) })} />
                </label>
                <label>
                  Sắp xếp các thẻ
                  <Select label="Sắp xếp các thẻ" value={draft.sortDocumentTabs ? "on" : "off"}
                    options={[{ value: "off", label: "Tắt" }, { value: "on", label: "Bật" }]}
                    onChange={value => setDraft({ ...draft, sortDocumentTabs: value === "on" })} />
                </label>
                {draft.sortDocumentTabs && <>
                  <label>
                    Tab SQL
                    <Select label="Vị trí tab SQL" value={draft.sqlTabsOnRight ? "right" : "left"}
                      options={[{ value: "left", label: "Bên trái" }, { value: "right", label: "Bên phải" }]}
                      onChange={value => setDraft({ ...draft, sqlTabsOnRight: value === "right" })} />
                  </label>
                  <label>
                    Tab chức năng
                    <Select label="Vị trí tab chức năng" value={draft.sqlTabsOnRight ? "left" : "right"}
                      options={[{ value: "left", label: "Bên trái" }, { value: "right", label: "Bên phải" }]}
                      onChange={value => setDraft({ ...draft, sqlTabsOnRight: value === "left" })} />
                  </label>
                </>}
              </div>
            )}
            {section === "tools" && (
              <div className="form">
                <label>
                  Crystal Reports executable
                  <input
                    value={draft.crystalPath}
                    onChange={(e) =>
                      setDraft({ ...draft, crystalPath: e.target.value })
                    }
                  />
                </label>
                <label>
                  SQL Profiler (PROFILER.EXE)
                  <input
                    value={draft.profiler18Path}
                    onChange={(e) =>
                      setDraft({ ...draft, profiler18Path: e.target.value })
                    }
                  />
                </label>
                <Button type="button" disabled={task.busy} onClick={() => void task.run(async () => {
                  const path = await request<string | null>("file.pick");
                  if (path) setDraft(old => ({ ...old, profiler18Path: path }));
                })}>Chọn PROFILER.EXE</Button>
                <label>
                  Debug SQL khi mở ứng dụng
                  <Select label="Debug SQL khi mở ứng dụng"
                    value={draft.profilerDebugPreference == null ? "default" : draft.profilerDebugPreference ? "on" : "off"}
                    options={[
                      { value: "default", label: "Mặc định (Tắt, chưa tùy chỉnh)" },
                      { value: "on", label: "Luôn bật" },
                      { value: "off", label: "Luôn tắt" },
                    ]}
                    onChange={(value) => setDraft({ ...draft,
                      profilerDebugPreference: value === "default" ? null : value === "on" })} />
                </label>
                <label className="settings-option-row">
                  <span>Kiểm tra cú pháp trước khi chạy</span>
                  <input type="checkbox" checked={draft.sqlValidateBeforeExecution ?? true}
                    onChange={event => setDraft({ ...draft, sqlValidateBeforeExecution: event.target.checked })} />
                </label>
                <p className="muted">Khi tắt, các câu hợp lệ trước lỗi có thể chạy và ghi dữ liệu trước khi LSCode báo lỗi.</p>
                <label className="settings-option-row">
                  <span>SQL trong công cụ dùng READ UNCOMMITTED (giảm khóa đọc, có thể đọc dữ liệu chưa commit)</span>
                  <input type="checkbox" checked={draft.sqlReadUncommitted ?? false}
                    onChange={(event) => setDraft({ ...draft, sqlReadUncommitted: event.target.checked })} />
                </label>
              </div>
            )}
            {section === "update" && (
              <div className="form settings-update">
                <div>
                  {update && <p>Phiên bản đang dùng {update.currentVersion}
                    {!!update.currentBuild && ` (bản dựng ${update.currentBuild})`}</p>}
                  {staging && <Button type="button" disabled={updateBusy || task.busy || dirty} onClick={() => void task.run(async () => {
                    const choice = await request<string>("window.update");
                    if (choice === "now") await onInstallUpdate();
                    if (choice === "later") setUpdateLater(true);
                  })}>Cập nhật LSCode từ mã nguồn</Button>}
                  {updateLater && <p role="status">LSCode sẽ cập nhật khi bạn đóng cửa sổ cuối cùng.</p>}
                  <Button type="button" disabled={updateBusy} onClick={() => void checkUpdate()}>
                    {updateStatus === "error" ? "Thử lại cập nhật" : "Cập nhật"}
                  </Button>
                  <div role="status" aria-live="polite">
                    {updateStatus === "checking" && "Đang kiểm tra bản cập nhật…"}
                    {updateStatus === "latest" && "Bạn đã dùng phiên bản mới nhất."}
                    {updateStatus === "available" && `Có phiên bản ${update?.availableVersion}${update?.availableBuild
                      ? ` (bản dựng ${update.availableBuild})` : ""}.`}
                    {updateStatus === "preparing" && "Đang tải và xác minh gói cập nhật…"}
                    {updateStatus === "closing" && "Đang chuẩn bị đóng ứng dụng…"}
                  </div>
                  {updateStatus === "error" && <p role="alert" className="error-text">{updateError}</p>}
                  {updateStatus === "available" && <Button type="button" variant="primary" onClick={() => dirty ? setConfirmation("update") : void installUpdate()}>
                    Cài đặt và khởi động lại
                  </Button>}
                </div>
              </div>
            )}
            {section === "activity" && (
              <ActivitySettings
                commands={commands}
                value={
                  draft.activityCommands ?? [
                    "profiler",
                    "compare",
                    "snippets",
                    "translation",
                  ]
                }
                onChange={(value) =>
                  setDraft({ ...draft, activityCommands: value })
                }
              />
            )}
            {section === "shortcuts" && (
              <div className="shortcut-settings">
                <label className="shortcut-search">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" aria-label="Tìm phím tắt" placeholder="Tìm lệnh hoặc phím tắt…"
                    value={shortcutQuery} onChange={event => setShortcutQuery(event.target.value)} />
                </label>
                <div className="shortcut-groups">
                  {groupedShortcuts.map(group => <section className="shortcut-group" key={group.id}>
                    <h3>{group.label}</h3>
                    {group.commands.map(([id, label, key]) => (
                      <div className="shortcut-row" key={id}>
                        <div><span>{label}</span><small>{id}</small></div>
                        <div className="shortcut-inputs">
                          {[0, 1].map((slot) => (
                            <input
                              key={slot}
                              aria-label={`${label} phím ${slot + 1}`}
                              value={(draft.shortcuts[id] ?? [key, ""])[slot] ?? ""}
                              placeholder={slot === 0 ? "Chưa đặt" : "Phím phụ"}
                              readOnly
                              onKeyDown={(e) => {
                                if (e.key === "Tab" || (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey)) return;
                                e.preventDefault();
                                if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
                                const values = [...(draft.shortcuts[id] ?? [key, ""])];
                                values[slot] = ["Backspace", "Delete"].includes(e.key) ? "" : keyboardGesture(e.nativeEvent);
                                setDraft({ ...draft, shortcuts: { ...draft.shortcuts, [id]: values } });
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </section>)}
                  {!groupedShortcuts.length && <p className="empty">Không tìm thấy phím tắt phù hợp.</p>}
                </div>
              </div>
            )}
          </fieldset>
        </section>
      </div>
      <div className="modal-footer settings-footer">
        {task.error && <p className="form-error" role="alert">{task.error}</p>}
        {invalidRoles.length > 0 && <p className="form-error" role="alert">Cần tăng độ tương phản cho {invalidRoles.join(", ")}.</p>}
        <div className="settings-footer-actions">
          {section === "shortcuts" && <Button disabled={saving} onClick={() => setDraft({ ...draft, shortcuts: {} })}>
            Khôi phục phím mặc định
          </Button>}
          <Button disabled={saving || cancellingUpdate || updateStatus === "closing"} onClick={closeSettings}>Hủy</Button>
          <Button variant="primary" disabled={!dirty || task.busy || saving || updateBusy || invalidRoles.length > 0} onClick={() => {
            setSaving(true);
            void task.run(async () => {
              validate();
              await onSave(draft);
            }).finally(() => setSaving(false));
          }}>
            {saving ? "Đang lưu…" : "Lưu thay đổi"}
          </Button>
        </div>
      </div>
      {confirmation && <ConfirmDialog title="Bỏ thay đổi cài đặt?"
        message={confirmation === "update"
          ? "Cài đặt còn thay đổi chưa lưu. Bỏ các thay đổi này để tiếp tục cập nhật?"
          : "Các thay đổi cài đặt chưa lưu sẽ bị bỏ."}
        cancelLabel="Tiếp tục chỉnh" confirmLabel="Bỏ thay đổi" danger
        onClose={() => { setConfirmation(null); resolveWindowClose(false); }} onConfirm={() => {
          setConfirmation(null);
          if (confirmation === "update") {
            setDraft(initial);
            void installUpdate();
          } else if (confirmation === "window") {
            setDraft(initial);
            resolveWindowClose(true);
          } else discardAndClose();
        }} />}
    </Modal>
  );
}
function ActivitySettings({
  commands,
  value,
  onChange,
}: {
  commands: string[][];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const ordered = [
    ...value,
    ...commands.map((c) => c[0]).filter((id) => !value.includes(id)),
  ];
  return (
    <div className="tool-list">
      {ordered.map((id) => {
        const command = commands.find((c) => c[0] === id);
        if (!command) return null;
        return (
          <div className="tool-toolbar" style={{ padding: 8 }} key={id}>
            <label className="inline-checks">
              <input
                type="checkbox"
                checked={value.includes(id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...value, id]
                      : value.filter((v) => v !== id),
                  )
                }
              />
              {command[1]}
            </label>
            <div className="toolbar-spacer" />
            {[-1, 1].map((step) => (
              <Button
                key={step}
                aria-label={`${step < 0 ? "Đưa lên" : "Đưa xuống"} ${command[1]}`}
                disabled={
                  !value.includes(id) ||
                  value.indexOf(id) + step < 0 ||
                  value.indexOf(id) + step >= value.length
                }
                onClick={() => {
                  const next = [...value],
                    from = next.indexOf(id),
                    to = from + step;
                  [next[from], next[to]] = [next[to], next[from]];
                  onChange(next);
                }}
              >
                {step < 0 ? "↑" : "↓"}
              </Button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
