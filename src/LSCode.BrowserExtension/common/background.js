const extensionApi = globalThis.browser ?? globalThis.chrome;
const memoryPending = new Map();

function callChrome(owner, method, ...args) {
  if (globalThis.browser) return Promise.resolve().then(() => owner[method](...args));
  return new Promise((resolve, reject) => {
    owner[method](...args, (value) => {
      const error = globalThis.chrome?.runtime?.lastError;
      if (error) reject(new Error(error.message)); else resolve(value);
    });
  });
}

async function ignoreCall(owner, method, ...args) {
  try { await callChrome(owner, method, ...args); } catch { /* API không hỗ trợ tùy chọn này thì bỏ qua. */ }
}

async function sessionSet(key, value) {
  if (extensionApi.storage.session) {
    await callChrome(extensionApi.storage.session, "set", { [key]: value });
  } else {
    memoryPending.set(key, value);
  }
}

async function sessionTake(key) {
  if (extensionApi.storage.session) {
    const values = await callChrome(extensionApi.storage.session, "get", key);
    await callChrome(extensionApi.storage.session, "remove", key);
    return values?.[key];
  }
  const value = memoryPending.get(key);
  memoryPending.delete(key);
  return value;
}

async function sessionRead(key) {
  if (extensionApi.storage.session) {
    const values = await callChrome(extensionApi.storage.session, "get", key);
    return values?.[key];
  }
  return memoryPending.get(key);
}

async function clearCookies(loginUrl) {
  const url = new URL(loginUrl);
  const cookies = await callChrome(extensionApi.cookies, "getAll", { url: url.href });
  await Promise.all((cookies ?? []).map((cookie) => {
    const domain = cookie.domain.replace(/^\./, "");
    const scheme = cookie.secure ? "https:" : url.protocol;
    return callChrome(extensionApi.cookies, "remove", {
      url: `${scheme}//${domain}${cookie.path || "/"}`,
      name: cookie.name,
      storeId: cookie.storeId,
    }).catch(() => undefined);
  }));
}

async function clearActiveTab(tabOverride) {
  const tabs = tabOverride ? [tabOverride] : await callChrome(extensionApi.tabs, "query", { active: true, currentWindow: true });
  const tab = tabs?.[0];
  if (!tab?.url || !/^https?:/i.test(tab.url)) throw new Error("Tab hiện tại không phải trang web FAST.");
  const origin = new URL(tab.url).origin;
  const lastLogin = await sessionRead(`lastLogin:${origin}`);
  await clearCookies(tab.url);
  if (lastLogin?.username && lastLogin?.password && lastLogin.expiresAt > Date.now()) {
    await sessionSet(`reloadLogin:${origin}`, { expiresAt: Date.now() + 30000 });
  }
  const loginUrl = new URL(tab.url);
  const main = loginUrl.pathname.match(/^(.*?\/Main)(?:\/|$)/i);
  loginUrl.pathname = `${main ? main[1] : loginUrl.pathname.replace(/\/[^/]*$/, "")}/Login.aspx`;
  loginUrl.search = "";
  loginUrl.hash = "";
  if (tab.id != null) await callChrome(extensionApi.tabs, "update", tab.id, { url: loginUrl.href });
  return { ok: true, url: loginUrl.href };
}

async function rememberRecent(loginUrl) {
  const values = await callChrome(extensionApi.storage.local, "get", "recent");
  const old = Array.isArray(values?.recent) ? values.recent : [];
  const url = new URL(loginUrl);
  const root = applicationRoot(url);
  const entry = {
    origin: url.origin,
    url: `${url.origin}${root || "/"}`,
    label: `${url.hostname}${root && root !== "/" ? root : ""}`,
    lastUsed: Date.now(),
  };
  const next = [entry, ...old.filter(item => item?.origin !== entry.origin)].slice(0, 20);
  await callChrome(extensionApi.storage.local, "set", { recent: next });
}

function applicationRoot(url) {
  const match = url.pathname.match(/^(.*?\/Main)(?:\/|$)/i);
  return (match ? match[1] : url.pathname).replace(/\/+$/, "").toLowerCase();
}

async function consumeTicket(endpoint, senderUrl) {
  const ticketUrl = new URL(endpoint);
  if (ticketUrl.protocol !== "http:" || ticketUrl.hostname !== "127.0.0.1" || !ticketUrl.pathname.startsWith("/lscode-login/"))
    throw new Error("Vé đăng nhập LSCode không hợp lệ.");

  const response = await fetch(ticketUrl.href, { cache: "no-store" });
  if (!response.ok) throw new Error("Vé đăng nhập đã hết hạn hoặc đã được sử dụng.");
  const ticket = await response.json();
  let loginUrl = new URL(ticket.loginUrl);
  if (loginUrl.protocol !== "http:" && loginUrl.protocol !== "https:") throw new Error("Địa chỉ đăng nhập không hợp lệ.");
  if (senderUrl) {
    const sender = new URL(senderUrl);
    if (sender.origin !== loginUrl.origin) {
      // FAST có thể chuyển hướng từ Host 2 (IP nội bộ) sang tên host web.
      // Chỉ chấp nhận chuyển hướng khi vẫn ở cùng phân hệ và cùng nhánh /Main.
      if (applicationRoot(sender) !== applicationRoot(loginUrl))
        throw new Error("Vé đăng nhập không thuộc chương trình đang mở.");
      loginUrl = new URL(loginUrl.pathname + loginUrl.search, sender.origin);
    }
  }
  if (!ticket.username || !ticket.password) throw new Error("Vé đăng nhập thiếu tài khoản.");

  await clearCookies(loginUrl.href);
  try { await rememberRecent(loginUrl.href); } catch { /* Lưu lịch sử không được làm hỏng đăng nhập. */ }
  await sessionSet(`login:${loginUrl.origin}`, {
    username: ticket.username,
    password: ticket.password,
    expiresAt: Date.now() + 90000,
  });
  await sessionSet(`lastLogin:${loginUrl.origin}`, {
    username: ticket.username,
    password: ticket.password,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  });
  return loginUrl.href;
}

extensionApi.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "lscode.consumeTicket") {
    consumeTicket(message.endpoint, sender?.tab?.url)
      .then((loginUrl) => sendResponse({ ok: true, loginUrl }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.takeLogin") {
    (async () => {
      const settings = await callChrome(extensionApi.storage.local, "get", "enabled");
      if (settings?.enabled === false) {
        sendResponse({ ok: false, disabled: true });
        return;
      }
      return sessionTake(`login:${message.origin}`).then(async (value) => {
        if (value && value.expiresAt > Date.now()) return value;
        const reload = await sessionTake(`reloadLogin:${message.origin}`);
        if (!reload || reload.expiresAt <= Date.now()) return undefined;
        return sessionRead(`lastLogin:${message.origin}`);
      })
      .then((value) => sendResponse(value && value.expiresAt > Date.now()
        ? { ok: true, username: value.username, password: value.password }
        : { ok: false }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    })().catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.getPopupState") {
    callChrome(extensionApi.storage.local, "get", ["enabled", "recent"])
      .then((values) => sendResponse({ enabled: values?.enabled !== false, recent: Array.isArray(values?.recent) ? values.recent : [] }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.setEnabled") {
    callChrome(extensionApi.storage.local, "set", { enabled: message.enabled !== false })
      .then(() => sendResponse({ ok: true, enabled: message.enabled !== false }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.getPopupMode") {
    sessionTake("popupMode")
      .then((value) => sendResponse({ mode: value?.expiresAt > Date.now() ? value.mode : "login" }))
      .catch(() => sendResponse({ mode: "login" }));
    return true;
  }
  if (message?.type === "lscode.prepareCurrentLogin") {
    callChrome(extensionApi.tabs, "query", { active: true, currentWindow: true })
      .then((tabs) => {
        const tab = tabs?.[0];
        if (!tab?.url || !/^https?:/i.test(tab.url)) throw new Error("Tab hiện tại không phải trang web FAST.");
        const origin = new URL(tab.url).origin;
        const value = sessionRead(`lastLogin:${origin}`);
        return Promise.resolve(value).then((lastLogin) => ({ ok: true, hasCredentials: !!lastLogin?.username && !!lastLogin?.password && lastLogin.expiresAt > Date.now() }));
      })
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.loginCurrent") {
    callChrome(extensionApi.tabs, "query", { active: true, currentWindow: true })
      .then(async (tabs) => {
        const tab = tabs?.[0];
        if (!tab?.url || !/^https?:/i.test(tab.url)) throw new Error("Tab hiện tại không phải trang web FAST.");
        const username = String(message.username || "").trim();
        const password = String(message.password || "");
        if (!username || !password) throw new Error("Nhập đầy đủ tên đăng nhập và mật khẩu.");
        await sessionSet(`lastLogin:${new URL(tab.url).origin}`, { username, password, expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
        return clearActiveTab(tab);
      })
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "lscode.clearCurrent") {
    clearActiveTab()
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});

async function createSettingsMenu() {
  if (!extensionApi.contextMenus) return;
  await ignoreCall(extensionApi.contextMenus, "removeAll");
  await ignoreCall(extensionApi.contextMenus, "create", {
    id: "lscode-settings",
    title: "Cài đặt LSCode - Tiện ích FAST",
    contexts: ["page"],
  });
  await ignoreCall(extensionApi.contextMenus, "create", {
    id: "lscode-settings-action",
    title: "Cài đặt LSCode - Tiện ích FAST",
    contexts: ["action"],
  });
}

async function openSettingsPopup() {
  const url = extensionApi.runtime.getURL("popup.html?settings=1");
  await sessionSet("popupMode", { mode: "settings", expiresAt: Date.now() + 10000 });
  if (extensionApi.action?.openPopup) {
    try {
      const result = extensionApi.action.openPopup();
      await Promise.race([
        Promise.resolve(result),
        new Promise((_, reject) => setTimeout(() => reject(new Error("action.openPopup timeout")), 1200)),
      ]);
      return;
    } catch { /* Dùng cửa sổ popup dự phòng trên trình duyệt chưa hỗ trợ action.openPopup. */ }
  }
  if (extensionApi.windows) {
    await callChrome(extensionApi.windows, "create", { url, type: "popup", width: 420, height: 560 });
  } else {
    await callChrome(extensionApi.tabs, "create", { url });
  }
}

if (extensionApi.contextMenus) {
  extensionApi.runtime.onInstalled.addListener(() => { void createSettingsMenu(); });
  extensionApi.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId !== "lscode-settings" && info.menuItemId !== "lscode-settings-action") return;
    void openSettingsPopup().catch(() => undefined);
  });
  void createSettingsMenu();
}
