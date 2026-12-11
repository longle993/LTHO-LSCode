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
  const unit = document.querySelector("#LoginExtender_cboUnit, select[id$='_cboUnit'], select[name$='cboUnit'], select[id*='Unit'], select[name*='Unit']");
  return username && password && submit ? { username, password, submit, unit } : null;
}

function assign(input, value) {
  input.focus();
  const nextValue = value ?? "";
  if (input.value === nextValue) return;
  input.value = nextValue;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function commitUsername(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", code: "Tab", keyCode: 9, which: 9, bubbles: true }));
  input.dispatchEvent(new KeyboardEvent("keyup", { key: "Tab", code: "Tab", keyCode: 9, which: 9, bubbles: true }));
  input.dispatchEvent(new Event("blur", { bubbles: true }));
  input.blur();
}

function chooseFirstUnit(unit) {
  if (!unit || !unit.options?.length || unit.value) return false;
  const option = [...unit.options].find((item) => item.value);
  if (!option) return false;
  unit.value = option.value;
  unit.dispatchEvent(new Event("input", { bubbles: true }));
  unit.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function clickLoginButton() {
  const submit = document.getElementById("LoginExtender_Ok")
    || document.querySelector("input[id$='_Ok'], button[id$='_Ok']");
  if (!submit || submit.disabled) return false;
  submit.focus();
  if (typeof submit.click === "function") submit.click();
  else submit.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window,
  }));
  return true;
}

function clickLoginConfirmation() {
  const attention = document.getElementById("LoginExtender_Attention")
    || [...document.querySelectorAll("[role='dialog'], [id*='Attention']")]
      .find((item) => /Tài khoản.*đăng nhập.*sử dụng/i.test(item.textContent || ""));
  const warningVisible = /Tài khoản[\s\S]*đăng nhập[\s\S]*sử dụng[\s\S]*Bạn có muốn đóng không?/i.test(document.body?.innerText || "");
  if (!attention && !warningVisible) return false;
  const selector = "button, input[type='button'], input[type='submit'], a, span";
  const candidates = [
    ...(attention ? [...attention.querySelectorAll(selector)] : []),
    ...(warningVisible ? [...document.querySelectorAll(selector)] : []),
  ];
  const isAnswer = (item) => /^(Có|Yes)$/i.test((item.value || item.textContent || "").trim());
  const answer = candidates.find((item) => isAnswer(item)
    && (item.offsetWidth || item.offsetHeight || item.getClientRects().length))
    || candidates.find(isAnswer);
  if (!answer) return false;
  answer.click();
  return true;
}

function retryLoginClick() {
  let attempts = 0;
  const timer = window.setInterval(() => {
    if (!/\/Main\/Login\.aspx$/i.test(location.pathname)) {
      window.clearInterval(timer);
      return;
    }
    if (clickLoginConfirmation()) {
      window.clearInterval(timer);
      return;
    }
    clickLoginButton();
    if (++attempts >= 30) window.clearInterval(timer);
  }, 100);
}

function waitForUnitAndSubmit(credentials) {
  let attempts = 0;
  let stableOptions = 0;
  let previousOptions = "";
  const timer = window.setInterval(() => {
    const elements = findLoginElements();
    if (!elements) {
      if (++attempts >= 20) window.clearInterval(timer);
      return;
    }
    if (elements.username.dataset.lscodeCommitted !== "1") {
      assign(elements.username, credentials.username);
      commitUsername(elements.username);
      elements.username.dataset.lscodeCommitted = "1";
    }
    if (elements.unit) {
      const options = [...elements.unit.options];
      const signature = options.map((item) => `${item.value}:${item.textContent}`).join("|");
      stableOptions = signature && signature === previousOptions ? stableOptions + 1 : 0;
      previousOptions = signature;
      if (!options.some((item) => item.value)) {
        if (++attempts < 40) return;
      } else if (!elements.unit.value) {
        chooseFirstUnit(elements.unit);
      }
      if (!elements.unit.value && ++attempts < 40) return;
      if (stableOptions < 1 && attempts < 40) return;
    }
    assign(elements.password, credentials.password);
    window.clearInterval(timer);
    window.setTimeout(retryLoginClick, 50);
  }, 150);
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
    waitForUnitAndSubmit(result);
  }, 100);
}

consumeFromAddress().then((redirecting) => {
  if (!redirecting) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fillLogin, { once: true });
    else void fillLogin();
  }
}).catch((error) => console.error("LSCode - Tiện ích FAST:", error));
