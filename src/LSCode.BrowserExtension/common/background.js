const api = globalThis.browser ?? globalThis.chrome;
const memory = new Map();
const receiving = new Set();
const restartingFromIcon = new Set();
const loginPath = /\/Main\/Login(?:\.aspx)?$/i;
const lifetime = 8 * 60 * 60 * 1000;

function call(owner, method, ...args) {
  if (globalThis.browser) return Promise.resolve().then(() => owner[method](...args));
  return new Promise((resolve, reject) => owner[method](...args, value => {
    const error = globalThis.chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve(value);
  }));
}

async function session(key, action, value) {
  const area = api.storage.session;
  if (!area) {
    if (action === "set") return memory.set(key, value);
    if (action === "remove") return memory.delete(key);
    return memory.get(key);
  }
  if (action === "set") return call(area, "set", { [key]: value });
  if (action === "remove") return call(area, "remove", key);
  return (await call(area, "get", key))[key];
}

async function validSession(key) {
  const value = await session(key, "get");
  if (value && value.expiresAt <= Date.now()) await session(key, "remove");
  return value?.expiresAt > Date.now() ? value : undefined;
}

function fastLoginUrl(value, strict = false) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new Error("Nhập địa chỉ Web Host HTTP(S) hợp lệ.");
  const main = /^(.*?)\/Main(?:\/|$)/i.exec(url.pathname);
  if (strict && !main) throw new Error("Tab hiện tại chưa mở một trang FAST trong thư mục Main.");
  const root = (main?.[1] ?? url.pathname).replace(/\/+$/, "");
  const modern = /\/Main\/[^/.]+\/?$/i.test(url.pathname);
  url.pathname = root + (modern ? "/Main/login" : "/Main/Login.aspx");
  url.search = "";
  url.hash = "";
  return url;
}

function identity(url) {
  return url.origin + url.pathname.replace(loginPath, "/Main/Login.aspx").toLowerCase();
}

function siteLabel(url) {
  const root = url.pathname.replace(loginPath, "");
  const name = root.split("/").filter(Boolean).at(-1) || url.hostname;
  try { return decodeURIComponent(name); } catch { return name; }
}

async function clearCookies(tab, url) {
  const stores = await call(api.cookies, "getAllCookieStores");
  const storeId = stores.find(store => store.tabIds.includes(tab.id))?.id;
  if (!storeId) throw new Error("Không xác định được kho cookie của tab hiện tại.");
  const cookies = (await Promise.all(url.map(page => call(api.cookies, "getAll", { url: page.href, storeId })))).flat();
  const host = url[0].hostname.toLowerCase();
  const own = new Map(cookies.filter(cookie => cookie.domain.replace(/^\./, "").toLowerCase() === host)
    .map(cookie => [JSON.stringify([cookie.name, cookie.path, cookie.partitionKey, cookie.firstPartyDomain]), cookie]));
  await Promise.all([...own.values()].map(cookie => call(api.cookies, "remove", {
    url: (cookie.secure ? "https://" : url[0].protocol + "//") + url[0].host + (cookie.path || "/"),
    name: cookie.name,
    storeId,
    ...(cookie.partitionKey ? { partitionKey: cookie.partitionKey } : {}),
    ...(cookie.firstPartyDomain ? { firstPartyDomain: cookie.firstPartyDomain } : {}),
  })));
}

async function localState() {
  const value = await call(api.storage.local, "get", ["enabled", "sites", "recent"]);
  return { enabled: value.enabled !== false, sites: value.sites ?? [], recent: value.recent ?? [] };
}

let updatingRecent = Promise.resolve();
function remember(url, label = siteLabel(url)) {
  const key = identity(url);
  const work = updatingRecent.then(async () => {
    const { recent } = await localState();
    const next = [{ key, url: url.href, label }, ...recent.filter(item => item.key !== key)].slice(0, 12);
    await call(api.storage.local, "set", { recent: next });
  });
  updatingRecent = work.catch(() => {});
  return updatingRecent;
}

function loginForTab(tabUrl, { sites, recent }) {
  const url = new URL(tabUrl);
  if (/\/Main(?:\/|$)/i.test(url.pathname)) return fastLoginUrl(tabUrl, true);
  url.pathname = url.pathname.replace(/\/Default\.aspx$/i, "/");
  const login = fastLoginUrl(url.href);
  const key = identity(login);
  const known = sites.some(site => matchesSite(site, login)) || recent.some(item => {
    if (item.key) return item.key === key;
    try { return identity(fastLoginUrl(item.url)) === key; } catch { return false; }
  });
  if (known) return login;
  throw new Error("Tab hiện tại chưa mở một hệ thống FAST đã biết.");
}

async function tabSite(tabId, root, state) {
  const tab = await call(api.tabs, "get", tabId);
  const url = loginForTab(tab.url, state);
  if (identity(url) !== root) throw new Error("Tab FAST đã đổi. Hãy mở lại tiện ích.");
  return { tab, url };
}

async function queueLogin(tabId, url, credentials) {
  const key = identity(url);
  await session("pending:" + tabId, "set", {
    ...credentials, key, expiresAt: Date.now() + 90000,
  });
  await session("last:" + key, "set", { ...credentials, expiresAt: Date.now() + lifetime });
}

async function restart(tab, url, credentials, label) {
  const current = new URL(tab.url || "about:blank");
  await clearCookies(tab, current.origin === url.origin && current.href !== url.href ? [url, current] : [url]);
  await session("pending:" + tab.id, "remove");
  if (credentials) await queueLogin(tab.id, url, credentials);
  if (current.href === url.href) await call(api.tabs, "reload", tab.id, { bypassCache: true });
  else await call(api.tabs, "update", tab.id, { url: url.href });
  await remember(url, label);
}

async function receiveLogin(sender) {
  const tabId = sender.tab?.id;
  if (tabId == null || sender.frameId !== 0 || !loginPath.test(new URL(sender.url).pathname)) return {};
  if (receiving.has(tabId)) return {};
  receiving.add(tabId);
  try {
    if (!(await localState()).enabled) return {};
    const key = "pending:" + tabId;
    const pending = await validSession(key);
    if (!pending || pending.key !== identity(fastLoginUrl(sender.url, true))) return {};
    await session(key, "remove");
    const { username, password, unit, auto } = pending;
    return { username, password, unit, auto };
  } finally {
    receiving.delete(tabId);
  }
}

async function consumeTicket(endpoint, sender) {
  const ticketUrl = new URL(endpoint);
  if (ticketUrl.protocol !== "http:" || ticketUrl.hostname !== "127.0.0.1" || ticketUrl.username || ticketUrl.password ||
      !/^\/lscode-login\/[0-9a-f]{64}$/.test(ticketUrl.pathname) || ticketUrl.search || ticketUrl.hash ||
      sender.frameId !== 0 || sender.tab?.id == null)
    throw new Error("Vé đăng nhập LSCode không hợp lệ.");
  if (!(await localState()).enabled) throw new Error("Tự đăng nhập đang tắt trong tiện ích LSCode.");
  const url = fastLoginUrl(sender.url);
  const response = await fetch(ticketUrl.href, { cache: "no-store", redirect: "error", credentials: "omit" });
  if (!response.ok) throw new Error("Vé đăng nhập đã hết hạn hoặc đã được sử dụng.");
  const ticket = await response.json();
  const allowed = [ticket.loginUrl, ticket.alternateLoginUrl].filter(Boolean).map(value => identity(fastLoginUrl(value, true)));
  if (!allowed.includes(identity(url))) throw new Error("Vé đăng nhập không thuộc Web Host của dự án.");
  if (!ticket.username || !ticket.password) throw new Error("Vé đăng nhập thiếu tài khoản.");
  await clearCookies(sender.tab, [url]);
  await queueLogin(sender.tab.id, url, { username: ticket.username, password: ticket.password, auto: true });
  await remember(url);
  return { loginUrl: url.href };
}

const text = (value, max) => String(value ?? "").trim().slice(0, max);

async function saveSite(message) {
  const draft = message.site ?? {};
  const { sites } = await localState();
  const existing = draft.id ? sites.find(item => item.id === draft.id) : undefined;
  if (draft.id && !existing) throw new Error("Hệ thống này đã bị xóa.");
  const host2 = fastLoginUrl(draft.host2).href;
  const host1 = draft.host1?.trim() ? fastLoginUrl(draft.host1).href : "";
  const site = {
    id: existing?.id ?? crypto.randomUUID(),
    label: text(draft.label, 100) || siteLabel(new URL(host2)),
    host2, host1,
    username: text(draft.username, 128),
    unit: text(draft.unit, 100),
    auto: draft.auto !== false,
    pinned: existing?.pinned ?? false,
  };
  const password = typeof message.password === "string" ? message.password : "";
  if (password && (!site.username || password.length > 256)) throw new Error("Kiểm tra tên đăng nhập và mật khẩu.");
  const changedAccount = existing && (existing.username !== site.username || existing.host1 !== host1 || existing.host2 !== host2);
  if (password) {
    await session("site:" + site.id, "set", { password, expiresAt: Date.now() + lifetime });
  } else if (changedAccount) {
    await session("site:" + site.id, "remove");
  }
  await call(api.storage.local, "set", { sites: [...sites.filter(item => item.id !== site.id), site] });
  return { site };
}

function matchesSite(site, url) {
  return [site.host2, site.host1].some(value => value && identity(new URL(value)) === identity(url));
}

async function currentCredentials(sites, url) {
  const last = await validSession("last:" + identity(url));
  if (last) return last;
  const site = sites.find(item => matchesSite(item, url));
  if (!site?.username) return undefined;
  const saved = await validSession("site:" + site.id);
  return saved && { username: site.username, password: saved.password, unit: site.unit, auto: site.auto };
}

async function popupState(tabId) {
  const state = await localState();
  const [active] = tabId == null
    ? await call(api.tabs, "query", { active: true, currentWindow: true })
    : [await call(api.tabs, "get", tabId).catch(() => undefined)];
  let current;
  if (active?.url && active.id != null) {
    try {
      const url = loginForTab(active.url, state);
      const credentials = await currentCredentials(state.sites, url);
      current = { tabId: active.id, key: identity(url), url: url.href, label: siteLabel(url),
        username: credentials?.username ?? "", canLogin: !!credentials };
    } catch { /* Trang không phải FAST thì chỉ mở bộ quản lý hệ thống. */ }
  }
  return { ...state, current };
}

async function popupCommand(message) {
  switch (message.type) {
    case "lscode.state": return popupState(message.tabId);
    case "lscode.enabled":
      await call(api.storage.local, "set", { enabled: !!message.enabled });
      return {};
    case "lscode.saveSite": return saveSite(message);
    case "lscode.pinSite":
    case "lscode.deleteSite": {
      const { sites } = await localState();
      const found = sites.find(site => site.id === message.id);
      if (!found) throw new Error("Hệ thống này đã bị xóa.");
      const deleting = message.type === "lscode.deleteSite";
      if (deleting) await session("site:" + found.id, "remove");
      await call(api.storage.local, "set", { sites: deleting ? sites.filter(site => site !== found)
        : sites.map(site => site === found ? { ...site, pinned: !site.pinned } : site) });
      return {};
    }
    case "lscode.openSite": {
      const { sites, recent, enabled } = await localState();
      const site = sites.find(item => item.id === message.id);
      const entry = recent.find(item => (item.key ?? item.url) === message.recentKey);
      if (!site && !entry) throw new Error("Không tìm thấy hệ thống.");
      const url = fastLoginUrl(site ? (message.host === 1 && site.host1 ? site.host1 : site.host2) : entry.url);
      const saved = site && await validSession("site:" + site.id);
      const credentials = enabled && (site ? (saved && { username: site.username, password: saved.password, unit: site.unit, auto: site.auto })
        : await currentCredentials(sites, url));
      // Create the tab before navigation so the one-use payload is bound to its ID.
      const tab = await call(api.tabs, "create", { url: credentials ? "about:blank" : url.href });
      const label = site?.label ?? entry?.label;
      if (credentials) await restart(tab, url, credentials, label);
      else await remember(url, label);
      return {};
    }
    case "lscode.current": {
      const state = await localState();
      const { tab, url } = await tabSite(message.tabId, message.key, state);
      const { sites, enabled } = state;
      let credentials;
      if (message.login) {
        if (!enabled) throw new Error("Bật tự đăng nhập trước khi kết nối.");
        if (message.username !== undefined) {
          const username = text(message.username, 128);
          const password = typeof message.password === "string" ? message.password : "";
          if (!username || !password || password.length > 256) throw new Error("Nhập đầy đủ tên đăng nhập và mật khẩu.");
          credentials = { username, password, unit: text(message.unit, 100), auto: message.auto !== false };
        } else {
          const saved = await currentCredentials(sites, url);
          if (saved) credentials = { ...saved, auto: true };
        }
        if (!credentials) throw new Error("Phiên trình duyệt chưa có mật khẩu cho hệ thống này.");
      }
      await restart(tab, url, credentials);
      return {};
    }
    default: throw new Error("Lệnh tiện ích không được hỗ trợ.");
  }
}

api.runtime.onMessage.addListener((message, sender, respond) => {
  if (!message?.type?.startsWith("lscode.")) return false;
  const popup = sender.url?.split(/[?#]/, 1)[0] === api.runtime.getURL("popup.html");
  const result = message.type === "lscode.takeLogin" ? receiveLogin(sender)
    : message.type === "lscode.consumeTicket" ? consumeTicket(message.endpoint, sender)
    : popup ? popupCommand(message)
    : Promise.reject(new Error("Nguồn yêu cầu không hợp lệ."));
  result.then(value => respond({ ...value, ok: true }))
    .catch(error => respond({ ok: false, error: error.message }));
  return true;
});

api.tabs.onRemoved.addListener(tabId => { void session("pending:" + tabId, "remove").catch(() => {}); });

api.runtime.onInstalled.addListener(async () => {
  await call(api.contextMenus, "removeAll").catch(() => {});
  for (const context of ["page", "action"]) {
    const options = { id: "lscode-settings-" + context, title: "Cài đặt LSCode - Tiện ích FAST", contexts: [context] };
    if (globalThis.browser) {
      try { await api.contextMenus.create(options); } catch { /* Menu không hỗ trợ trên trình duyệt này. */ }
    } else await call(api.contextMenus, "create", options).catch(() => {});
  }
});

async function openUtility(tab, mode) {
  const query = new URLSearchParams({ mode });
  const tabId = tab?.id;
  if (tabId != null) query.set("tab", String(tabId));
  const popup = "popup.html?" + query.toString();
  if (tabId != null && api.action.openPopup) {
    try {
      await call(api.action, "setPopup", { tabId, popup });
      await api.action.openPopup({ windowId: tab.windowId });
      return;
    } catch { /* Trình duyệt cũ dùng cửa sổ tiện ích. */ }
    finally {
      // Clear the temporary popup so the next toolbar click is an action.
      await call(api.action, "setPopup", { tabId, popup: "" }).catch(() => {});
    }
  }
  await call(api.windows, "create", { url: api.runtime.getURL(popup), type: "popup", width: 454, height: 640 });
}

async function handleAction(tab) {
  if (tab?.id == null || restartingFromIcon.has(tab.id)) return;
  restartingFromIcon.add(tab.id);
  try {
    const state = await localState();
    let url;
    try { url = loginForTab(tab.url, state); } catch { /* Không phải trang FAST. */ }
    if (!url || !state.enabled) return await openUtility(tab, "settings");
    const credentials = await currentCredentials(state.sites, url);
    if (!credentials) return await openUtility(tab, "login");
    const current = await tabSite(tab.id, identity(url), state);
    await restart(current.tab, url, { ...credentials, auto: true });
  } catch {
    await openUtility(tab, "error").catch(() => {});
  } finally {
    restartingFromIcon.delete(tab.id);
  }
}

api.action.onClicked.addListener(handleAction);

api.contextMenus.onClicked.addListener((info, tab) => {
  if (["lscode-settings-page", "lscode-settings-action"].includes(info.menuItemId))
    void openUtility(tab, "settings").catch(() => {});
});
