const api = globalThis.browser ?? globalThis.chrome;
const isLoginPage = () => /\/Main\/Login(?:\.aspx)?$/i.test(location.pathname);

function send(message) {
  if (globalThis.browser) return api.runtime.sendMessage(message);
  return new Promise((resolve, reject) => api.runtime.sendMessage(message, value => {
    const error = globalThis.chrome.runtime.lastError;
    if (error) reject(new Error(error.message));
    else resolve(value);
  }));
}

function elements() {
  const username = document.querySelector("input[id$='_txtUserName']");
  const password = document.querySelector("input[type=password][id$='_txtPassword']");
  const submit = document.querySelector("input[id$='_Ok'], button[id$='_Ok']");
  const unit = document.querySelector("select[id$='_cboUnit']");
  if (!username || !password || !submit) return undefined;
  const prefix = username.id.slice(0, -"_txtUserName".length);
  if (password.id !== prefix + "_txtPassword" || submit.id !== prefix + "_Ok") return undefined;
  const company = document.getElementById(prefix + "_cboEntity");
  return { username, password, submit, unit, company, prefix };
}

function update(input, value) {
  if (input.value === value) return;
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

async function until(check, timeout) {
  const end = performance.now() + timeout;
  let value;
  while (isLoginPage() && performance.now() < end) {
    value = check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 60));
  }
}

function visible(control) {
  return control?.isConnected && control.getClientRects().length > 0 && !control.disabled;
}

function unitOption(unit, preferred) {
  const options = [...unit.options].filter(option => !option.disabled && option.value && option.textContent.trim());
  if (!preferred) return options.find(option => option.selected) ?? options[0];
  const term = preferred.toLowerCase();
  return options.find(option => option.value.toLowerCase() === term || option.textContent.trim().toLowerCase() === term);
}

function commitUsername(form, username) {
  if (form.username.value === username && form.unit && !unitOption(form.unit)) {
    form.username.blur();
    if (form.submit.disabled || unitOption(form.unit)) return;
    // FAST compares the value at focus and blur. Re-enter a prefilled name so it loads Đơn vị.
    form.username.value = "";
  }
  form.username.focus();
  update(form.username, username);
  form.username.blur();
}

function activeSessionConfirmation(prefix) {
  const modal = document.getElementById(prefix + "_backgroundElement");
  const alert = visible(modal) ? modal : document.getElementById(prefix + "_Attention");
  if (!visible(alert) ||
      !/tài khoản[\s\S]*đăng nhập[\s\S]*sử dụng|account[\s\S]*(?:has been accessed|logged in|in use)/i.test(alert.textContent))
    return undefined;
  if (alert === modal && !/có muốn đóng không|terminate the previous session/i.test(alert.textContent))
    return undefined;
  return [...alert.querySelectorAll("button,input[type=button],a,[role=button],.Attention span")]
    .find(control => visible(control) && /^(có|yes)$/i.test((control.value || control.textContent).trim()));
}

async function fill(credentials) {
  const form = await until(() => {
    const current = elements();
    if (!current || !visible(current.username)) return undefined;
    if (current.company?.getClientRects().length && (!current.company.value || current.submit.disabled)) return undefined;
    return current;
  }, 12000);
  if (!form) return;
  commitUsername(form, credentials.username);
  const account = credentials.username.trim().toLowerCase();
  const isCurrentAccount = input => input.value.trim().toLowerCase() === account;

  let stable = "";
  let observedAt = 0;
  const ready = await until(() => {
    const current = elements();
    if (!current || !isCurrentAccount(current.username) || !visible(current.password)) return undefined;
    update(current.password, credentials.password);
    if (current.submit.disabled) return undefined;
    if (!current.unit) return current;
    const option = unitOption(current.unit, credentials.unit);
    if (!option || current.unit.disabled) return undefined;
    const signature = [...current.unit.options].map(item => item.value + ":" + item.textContent).join("|");
    if (signature !== stable) {
      stable = signature;
      observedAt = performance.now();
      return undefined;
    }
    if (performance.now() - observedAt < 100) return undefined;
    update(current.unit, option.value);
    return current;
  }, 6500);

  if (!ready || credentials.auto === false) return;
  const submit = await until(() => {
    const current = elements();
    if (!current || !visible(current.submit) ||
        !isCurrentAccount(current.username) || current.password.value !== credentials.password)
      return undefined;
    if (current.unit && !unitOption(current.unit, credentials.unit)?.selected) return undefined;
    return current.submit;
  }, 2500);
  if (!submit) return;
  submit.click();
  const confirmation = await until(() => activeSessionConfirmation(ready.prefix), 15000);
  const current = confirmation && elements();
  if (current && isCurrentAccount(current.username) && current.password.value === credentials.password)
    confirmation.click();
}

async function start() {
  const endpoint = new URLSearchParams(location.hash.slice(1)).get("lscode-login");
  if (endpoint) {
    history.replaceState(null, "", location.pathname + location.search);
    const result = await send({ type: "lscode.consumeTicket", endpoint });
    if (!result?.ok) throw new Error(result?.error || "Không nhận được vé đăng nhập.");
    location.replace(result.loginUrl);
    return;
  }
  if (!isLoginPage()) return;
  const result = await send({ type: "lscode.takeLogin" });
  if (!result?.ok || !result.username || !result.password) return;
  if (document.readyState === "loading")
    await new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  await fill(result);
}

function run() {
  void start().catch(error => console.warn("LSCode - Tiện ích FAST:", error.message));
}

window.addEventListener("hashchange", () => {
  if (new URLSearchParams(location.hash.slice(1)).has("lscode-login")) run();
});
run();
