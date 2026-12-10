const lsApi = globalThis.browser ?? globalThis.chrome;

function send(message) {
  if (globalThis.browser) return lsApi.runtime.sendMessage(message);
  return new Promise((resolve, reject) => {
    lsApi.runtime.sendMessage(message, (response) => {
      const error = globalThis.chrome?.runtime?.lastError;
      if (error) reject(new Error(error.message)); else resolve(response);
    });
  });
}

function ticketEndpoint() {
  const parameters = new URLSearchParams(location.hash.startsWith("#") ? location.hash.slice(1) : location.hash);
  return parameters.get("lscode-login");
}

async function consumeFromAddress() {
  const endpoint = ticketEndpoint();
  if (!endpoint) return false;
  history.replaceState(null, "", location.pathname + location.search);
  const result = await send({ type: "lscode.consumeTicket", endpoint });
  if (!result?.ok) throw new Error(result?.error || "Không nhận được vé đăng nhập từ LSCode.");
  location.replace(result.loginUrl);
  return true;
}

function findLoginElements() {
  const username = document.querySelector("#LoginExtender_txtUserName, input[id$='txtUserName'], input[name$='txtUserName']");
  const password = document.querySelector("#LoginExtender_txtPassword, input[id$='txtPassword'], input[name$='txtPassword']");
  const submit = document.querySelector("#LoginExtender_Ok, input[id$='_Ok'], button[id$='_Ok']");
  return username && password && submit ? { username, password, submit } : null;
}

function assign(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

async function fillLogin() {
  if (!/\/Main\/Login\.aspx$/i.test(location.pathname)) return;
  const result = await send({ type: "lscode.takeLogin", origin: location.origin });
  if (!result?.ok) return;
  const deadline = Date.now() + 15000;
  const timer = setInterval(() => {
    const elements = findLoginElements();
    if (!elements && Date.now() < deadline) return;
    clearInterval(timer);
    if (!elements) return;
    assign(elements.username, result.username);
    assign(elements.password, result.password);
    elements.submit.click();
  }, 100);
}

consumeFromAddress().then((redirecting) => {
  if (!redirecting) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fillLogin, { once: true });
    else void fillLogin();
  }
}).catch((error) => console.error("LS - Tiện ích:", error));
