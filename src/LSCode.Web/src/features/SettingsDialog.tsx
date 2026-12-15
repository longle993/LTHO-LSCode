import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { Button, IconButton, Modal, Select } from "../ui";
import { request } from "../bridge";
import type { Settings } from "../bridge";
import { keyboardGesture, shortcutGroupFor, shortcutGroups } from "../commands";
import { useTask } from "./useTask";
import { buttonRoles, buttonThemeStyle, colorParts, isButtonColor, luminance, themeLabel, themes, type ButtonRole } from "../buttonTheme";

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
  initialSection = "general",
}: {
  settings: Settings;
  commands: string[][];
  onSave: (s: Settings) => Promise<void>;
  onClose: () => void;
  onInstallUpdate: (token: string) => Promise<void>;
  initialSection?: "general" | "shortcuts";
}) {
  const [draft, setDraft] = useState({
      ...settings,
      shortcuts: { ...settings.shortcuts },
    }),
    [section, setSection] = useState<string>(initialSection),
    [shortcutQuery, setShortcutQuery] = useState("");
  const task = useTask();
  const [update, setUpdate] = useState<{ currentVersion: string; availableVersion?: string | null }>();
  const [updateStatus, setUpdateStatus] = useState<"idle" | "checking" | "latest" | "available" | "preparing" | "closing" | "error">("idle");
  const [cancellingUpdate, setCancellingUpdate] = useState(false);
  const cancelRequested = useRef(false);
  const [updateError, setUpdateError] = useState("");
  useEffect(() => {
    let active = true;
    void request<{ currentVersion: string }>("update.info").then(info => {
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
  function closeSettings() {
    if (cancelRequested.current || updateStatus === "closing") return;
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
        if (used.has(normalized))
          throw new Error(
            `Phím ${gesture} trùng giữa ${label} và ${used.get(normalized)}.`,
          );
        used.set(normalized, label);
      }
    }
  }
  return (
    <Modal title="Cài đặt không gian làm việc" onClose={closeSettings} wide>
      <div className="tool-body">
        <div className="settings-tabs" role="tablist" aria-label="Nhóm cài đặt">
          <Button
            role="tab"
            aria-selected={section === "general"}
            variant={section === "general" ? "secondary" : "ghost"}
            onClick={() => setSection("general")}
          >
            Giao diện
          </Button>
          <Button
            role="tab"
            aria-selected={section === "activity"}
            variant={section === "activity" ? "secondary" : "ghost"}
            onClick={() => setSection("activity")}
          >
            Lối tắt bên trái
          </Button>
          <Button
            role="tab"
            aria-selected={section === "shortcuts"}
            variant={section === "shortcuts" ? "secondary" : "ghost"}
            onClick={() => setSection("shortcuts")}
          >
            Phím tắt
          </Button>
        </div>
        {section === "general" ? (
          <div className="form">
            <div>
              {update && <p>Phiên bản đang dùng {update.currentVersion}</p>}
              <Button type="button" disabled={updateBusy} onClick={() => void checkUpdate()}>
                {updateStatus === "error" ? "Thử lại cập nhật" : "Cập nhật"}
              </Button>
              <div role="status" aria-live="polite">
                {updateStatus === "checking" && "Đang kiểm tra bản cập nhật…"}
                {updateStatus === "latest" && "Bạn đã dùng phiên bản mới nhất."}
                {updateStatus === "available" && `Có phiên bản ${update?.availableVersion}.`}
                {updateStatus === "preparing" && "Đang tải và xác minh gói cập nhật…"}
                {updateStatus === "closing" && "Đang chuẩn bị đóng ứng dụng…"}
              </div>
              {updateStatus === "error" && <p role="alert" className="error-text">{updateError}</p>}
              {updateStatus === "available" && <Button type="button" variant="primary" onClick={() => void installUpdate()}>
                Cài đặt và khởi động lại
              </Button>}
            </div>
            <label>
              Theme
              <Select
                label="Theme"
                value={draft.theme}
                options={themes.map((v) => ({
                  value: v,
                  label: themeLabel(v),
                }))}
                onChange={(v) => setDraft({ ...draft, theme: v })}
              />
            </label>
            <div className="inline-checks">
              <label>
                <input type="checkbox" checked={draft.particleEffectsEnabled ?? true}
                  onChange={(event) => setDraft({ ...draft, particleEffectsEnabled: event.target.checked })} />
                Hiệu ứng hạt
              </label>
            </div>
            <div className="inline-checks">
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
            {invalidRoles.length > 0 && <p role="alert" className="error-text">Cần tăng độ tương phản cho {invalidRoles.join(", ")}.</p>}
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
            <label className="inline-checks">
              <input type="checkbox" checked={draft.sqlReadUncommitted ?? false}
                onChange={(event) => setDraft({ ...draft, sqlReadUncommitted: event.target.checked })} />
              SQL trong công cụ dùng READ UNCOMMITTED (giảm khóa đọc, có thể đọc dữ liệu chưa commit)
            </label>
            <p className="muted">
              Giữ dữ liệu tại %LocalAppData%\LSCode hoặc LSCODE_DATA_HOME.
              WebView không lưu mật khẩu trong trình duyệt.
            </p>
          </div>
        ) : section === "activity" ? (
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
        ) : (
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
                            if (e.key === "Tab") return;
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
        <p className="form-error">{task.error}</p>
      </div>
      <div className="modal-footer">
        {section === "shortcuts" && <Button onClick={() => setDraft({ ...draft, shortcuts: {} })}>
          Khôi phục phím mặc định
        </Button>}
        <Button disabled={cancellingUpdate || updateStatus === "closing"} onClick={closeSettings}>Hủy</Button>
        <Button
          variant="primary"
          disabled={task.busy || updateBusy || invalidRoles.length > 0}
          onClick={() =>
            void task.run(async () => {
              validate();
              await onSave(draft);
            })
          }
        >
          Lưu cài đặt
        </Button>
      </div>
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
    <div className="tool-list" style={{ maxHeight: 420 }}>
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
