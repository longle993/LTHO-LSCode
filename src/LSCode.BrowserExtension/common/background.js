const extensionApi = globalThis.browser ?? globalThis.chrome;
const memoryPending = new Map();

function callChrome(owner, method, ...args) {
  if (globalThis.browser) return owner[method](...args);
  return new Promise((resolve, reject) => {
    owner[method](...args, (value) => {
      const error = globalThis.chrome?.runtime?.lastError;
      if (error) reject(new Error(error.message)); else resolve(value);
    });
  });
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

async function consumeTicket(endpoint, senderUrl) {
  const ticketUrl = new URL(endpoint);
  if (ticketUrl.protocol !== "http:" || ticketUrl.hostname !== "127.0.0.1" || !ticketUrl.pathname.startsWith("/lscode-login/"))
    throw new Error("Vé đăng nhập LSCode không hợp lệ.");

  const response = await fetch(ticketUrl.href, { cache: "no-store" });
  if (!response.ok) throw new Error("Vé đăng nhập đã hết hạn hoặc đã được sử dụng.");
  const ticket = await response.json();
  const loginUrl = new URL(ticket.loginUrl);
  if (loginUrl.protocol !== "http:" && loginUrl.protocol !== "https:") throw new Error("Địa chỉ đăng nhập không hợp lệ.");
  if (senderUrl && new URL(senderUrl).origin !== loginUrl.origin) throw new Error("Vé đăng nhập không thuộc chương trình đang mở.");
  if (!ticket.username || !ticket.password) throw new Error("Vé đăng nhập thiếu tài khoản.");

  await clearCookies(loginUrl.href);
  await sessionSet(`login:${loginUrl.origin}`, {
    username: ticket.username,
    password: ticket.password,
    expiresAt: Date.now() + 90000,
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
    sessionTake(`login:${message.origin}`)
      .then((value) => sendResponse(value && value.expiresAt > Date.now()
        ? { ok: true, username: value.username, password: value.password }
        : { ok: false }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});
