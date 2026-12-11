const extensionApi = globalThis.browser ?? globalThis.chrome;
function sendMessage(message) {
  if (globalThis.browser) return extensionApi.runtime.sendMessage(message);
  return new Promise((resolve, reject) => extensionApi.runtime.sendMessage(message, (value) => { const error = globalThis.chrome?.runtime?.lastError; if (error) reject(new Error(error.message)); else resolve(value); }));
}
const state = { enabled: true, recent: [] }; const $ = (id) => document.getElementById(id);
function setStatus(message, error = false) { const node = $("status"); node.textContent = message; node.style.color = error ? "#ff9a9a" : "#8de5c5"; }
function showLoginForm() { $("loginForm").classList.add("visible"); $("loginUsername").focus(); }
function render() {
  const query = ($("search").value || "").trim().toLowerCase(); const items = state.recent.filter(item => !query || `${item.label} ${item.url}`.toLowerCase().includes(query)); const root = $("recent"); root.replaceChildren();
  if (!items.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = query ? "Không tìm thấy phiên phù hợp." : "Chưa có phiên FAST nào được mở từ LSCode."; root.append(empty); return; }
  for (const item of items) { const row = document.createElement("div"); row.className = "item"; const badge = document.createElement("div"); badge.className = "badge"; badge.textContent = (item.label || "F").slice(0, 2).toUpperCase(); const main = document.createElement("div"); main.className = "item-main"; const label = document.createElement("div"); label.className = "label"; label.textContent = item.label || item.origin; const url = document.createElement("div"); url.className = "url"; url.textContent = item.url || item.origin; main.append(label, url); row.append(badge, main); root.append(row); }
}
async function load() {
  try {
    const mode = await sendMessage({ type: "lscode.getPopupMode" });
    if (mode?.mode === "login" && !location.search.includes("settings=1")) {
      const prepared = await sendMessage({ type: "lscode.prepareCurrentLogin" });
      if (!prepared?.ok) throw new Error(prepared?.error || "Không thể đọc tab hiện tại.");
      if (!prepared.hasCredentials) { showLoginForm(); setStatus("Web này chưa có user. Nhập tài khoản để đăng nhập."); return; }
      const result = await sendMessage({ type: "lscode.clearCurrent" });
      if (!result?.ok) throw new Error(result?.error || "Không thể xóa cookies.");
      setStatus("Đã xóa cookies và mở lại màn hình đăng nhập.");
      setTimeout(() => window.close(), 250);
      return;
    }
    const result = await sendMessage({ type: "lscode.getPopupState" });
    state.enabled = result?.enabled !== false; state.recent = Array.isArray(result?.recent) ? result.recent : [];
    $("enabled").checked = state.enabled; $("toggleText").textContent = state.enabled ? "ON" : "OFF"; render();
  } catch (error) { setStatus(error.message, true); }
}
$("enabled").addEventListener("change", async (event) => { state.enabled = event.target.checked; $("toggleText").textContent = state.enabled ? "ON" : "OFF"; await sendMessage({ type: "lscode.setEnabled", enabled: state.enabled }); setStatus(state.enabled ? "Đã bật tự động đăng nhập." : "Đã tắt tự động đăng nhập."); });
$("search").addEventListener("input", render); $("add").addEventListener("click", () => setStatus("Thêm phiên mới bằng nút Mở với user mặc định trong LSCode.")); $("settings").addEventListener("click", () => setStatus("Cài đặt tài khoản thực hiện trong LSCode."));
$("loginForm").addEventListener("submit", async (event) => { event.preventDefault(); const button = event.currentTarget.querySelector("button"); button.disabled = true; try { const result = await sendMessage({ type: "lscode.loginCurrent", username: $("loginUsername").value, password: $("loginPassword").value }); if (!result?.ok) throw new Error(result?.error || "Không thể đăng nhập."); setStatus("Đã mở màn hình đăng nhập và đang tự điền user."); setTimeout(() => window.close(), 250); } catch (error) { setStatus(error.message, true); button.disabled = false; } });
$("clear").addEventListener("click", async () => { try { const result = await sendMessage({ type: "lscode.clearCurrent" }); if (!result?.ok) throw new Error(result?.error || "Không thể xóa cookies."); setStatus("Đã xóa cookies và mở lại màn hình đăng nhập."); } catch (error) { setStatus(error.message, true); } });
void load();
