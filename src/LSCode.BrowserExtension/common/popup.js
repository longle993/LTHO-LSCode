const api = globalThis.browser ?? globalThis.chrome;
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sourceTab = params.get("tab");
let state;
let editedId;
let busy = false;

async function send(type, fields = {}) {
  const message = { type: "lscode." + type, ...fields };
  const result = globalThis.browser ? await api.runtime.sendMessage(message)
    : await new Promise((resolve, reject) => api.runtime.sendMessage(message, value => {
      const error = globalThis.chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(value);
    }));
  if (!result?.ok) throw new Error(result?.error || "Tiện ích chưa phản hồi.");
  return result;
}

function status(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}

async function run(work) {
  if (busy) return;
  busy = true;
  document.querySelector("main")?.setAttribute("aria-busy", "true");
  status("");
  try { await work(); }
  catch (error) { status(error.message, true); }
  finally {
    document.querySelector("main")?.removeAttribute("aria-busy");
    busy = false;
  }
}

function button(label, action, caption = label) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = caption;
  control.title = label;
  control.setAttribute("aria-label", label);
  control.addEventListener("click", () => void run(action));
  return control;
}

function show(form) {
  $("catalog").hidden = !!form;
  $("siteForm").hidden = form !== "siteForm";
  $("loginForm").hidden = form !== "loginForm";
  if (form !== "siteForm") $("sitePassword").value = "";
  if (form !== "loginForm") $("loginPassword").value = "";
}

function openForm(site, copy = false) {
  editedId = copy ? undefined : site?.id;
  $("siteForm").reset();
  $("siteHeading").textContent = editedId ? "Sửa hệ thống" : copy ? "Nhân bản hệ thống" : "Thêm hệ thống";
  $("siteLabel").value = copy ? site.label + " (bản sao)" : site?.label ?? state.current?.label ?? "";
  $("host2").value = site?.host2 ?? state.current?.url ?? "";
  $("host1").value = site?.host1 ?? "";
  $("siteUsername").value = site?.username ?? state.current?.username ?? "";
  $("siteUnit").value = site?.unit ?? "";
  $("siteAuto").checked = site?.auto !== false;
  show("siteForm");
  $("siteLabel").select();
}

async function currentAction(login, account = {}) {
  const { tabId, key } = state.current;
  await send("current", { tabId, key, login, ...account });
  window.close();
}

function prepareCurrent() {
  if (state.current.canLogin) return currentAction(true);
  $("loginForm").reset();
  $("loginUsername").value = state.current.username;
  show("loginForm");
  (state.current.username ? $("loginPassword") : $("loginUsername")).focus();
}

function render() {
  $("enabled").checked = state.enabled;
  $("currentTitle").hidden = !state.current;
  $("currentTitle").textContent = state.current?.url ?? "";
  $("currentLogin").hidden = !state.current || !state.enabled;
  $("clear").hidden = !state.current;
  const query = $("search").value.trim().toLocaleLowerCase("vi");
  const matches = item => [item.label, item.url, item.host2, item.host1, item.username]
    .some(value => value?.toLocaleLowerCase("vi").includes(query));
  const recent = state.recent.filter(matches).slice(0, 5);
  $("recent").replaceChildren(...recent.map(item => button("Mở gần đây: " + item.label, async () => {
    await send("openSite", { recentKey: item.key ?? item.url });
    window.close();
  }, item.label)));
  if (!recent.length) $("recent").textContent = query ? "Không có kết quả." : "Chưa có truy cập.";
  const sites = state.sites.filter(matches).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.label.localeCompare(b.label, "vi"));
  const cards = sites.map(site => {
    const row = document.createElement("div");
    row.className = site.pinned ? "system pinned" : "system";
    const open = async host => { await send("openSite", { id: site.id, host }); window.close(); };
    const title = button("Mở " + site.label + " bằng Web Host 2", () => open(2));
    title.className = "system-title";
    const name = document.createElement("strong");
    name.textContent = site.label;
    const detail = document.createElement("small");
    detail.textContent = [new URL(site.host2).host, site.username, site.auto ? "Tự đăng nhập" : "Chỉ điền"].filter(Boolean).join(" · ");
    title.replaceChildren(name, detail);
    const actions = document.createElement("div");
    actions.className = "row-actions";
    if (site.host1) actions.append(button("Mở " + site.label + " bằng Web Host 1", () => open(1), "Host 1"));
    actions.append(
      button((site.pinned ? "Bỏ ghim " : "Ghim ") + site.label, async () => {
        await send("pinSite", { id: site.id });
        await refresh();
      }, site.pinned ? "★" : "☆"),
      button("Sửa " + site.label, () => openForm(site), "Sửa"),
      button("Nhân bản " + site.label, () => openForm(site, true), "Sao"),
      button("Xóa " + site.label, async () => {
        if (!window.confirm("Xóa hệ thống " + site.label + "?")) return;
        await send("deleteSite", { id: site.id });
        await refresh();
        status("Đã xóa hệ thống.");
      }, "×"),
    );
    row.append(title, actions);
    return row;
  });
  $("sites").replaceChildren(...cards);
  if (!cards.length) $("sites").textContent = query ? "Không có hệ thống phù hợp." : "Chưa lưu hệ thống nào.";
}

async function refresh() {
  state = await send("state", { tabId: state?.current?.tabId ?? (/^\d+$/.test(sourceTab ?? "") ? Number(sourceTab) : undefined) });
  render();
}

$("enabled").addEventListener("change", () => void run(async () => {
  try { await send("enabled", { enabled: $("enabled").checked }); }
  finally { await refresh(); }
}));
$("search").addEventListener("input", () => { if (state) render(); });
$("add").addEventListener("click", () => { if (state) openForm(); });
$("currentLogin").addEventListener("click", () => void run(prepareCurrent));
$("clear").addEventListener("click", () => void run(() => currentAction(false)));
for (const control of document.querySelectorAll("[data-close-form]"))
  control.addEventListener("click", () => { if (!busy) show(); });

$("siteForm").addEventListener("submit", event => {
  event.preventDefault();
  void run(async () => {
    const result = await send("saveSite", {
      site: {
        id: editedId, label: $("siteLabel").value, host2: $("host2").value, host1: $("host1").value,
        username: $("siteUsername").value, unit: $("siteUnit").value, auto: $("siteAuto").checked,
      },
      password: $("sitePassword").value,
    });
    editedId = result.site.id;
    $("sitePassword").value = "";
    if (event.submitter?.value === "open") {
      await send("openSite", { id: editedId });
      window.close();
    } else {
      show();
      await refresh();
      status("Đã lưu hệ thống.");
    }
  });
});
$("loginForm").addEventListener("submit", event => {
  event.preventDefault();
  void run(() => currentAction(true, {
    username: $("loginUsername").value, password: $("loginPassword").value,
    unit: $("loginUnit").value, auto: $("loginAuto").checked,
  }));
});
document.addEventListener("keydown", event => {
  if (event.key === "F4" && state && !busy) {
    event.preventDefault();
    openForm();
  }
});

void run(async () => {
  await refresh();
  const mode = params.get("mode");
  if (mode === "login" && state.enabled && state.current) await prepareCurrent();
  if (mode === "error") status("Chưa đăng nhập lại được. Kiểm tra tab FAST rồi thử lại.", true);
});
