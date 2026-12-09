const BASE = "http://127.0.0.1:9222";
const APP = "http://localhost:3000";

const target = await fetch(`${BASE}/json/new?${encodeURIComponent(APP)}`, { method: "PUT" }).then((r) => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
const events = [];
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  } else if (message.method) {
    events.push(message);
  }
});
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text + " " + (result.exceptionDetails.exception?.description || ""));
  }
  return result.result?.value;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function navigate(path) {
  await send("Page.navigate", { url: APP + path });
  await sleep(1400);
  await evaluate(`document.readyState`);
}

async function text(selector) {
  return evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent?.trim() || ""`);
}

const results = [];
function check(name, pass, detail = "") {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });

  await navigate("/");
  const noteCount = await evaluate(`document.querySelectorAll('.swipe-shell').length`);
  check("home renders six notes", noteCount === 6, `count=${noteCount}`);
  check("home title", (await evaluate("document.title")).includes("萌记"), await evaluate("document.title"));

  await evaluate(`document.querySelector('.avatar-btn')?.click()`);
  await sleep(350);
  check("drawer opens", await evaluate(`document.querySelector('.drawer')?.classList.contains('is-open')`));
  await evaluate(`document.querySelector('.drawer__close')?.click()`);
  await sleep(250);
  check("drawer closes", !(await evaluate(`document.querySelector('.drawer')?.classList.contains('is-open')`)));

  await evaluate(`document.querySelector('#note-search')?.focus()`);
  await send("Input.insertText", { text: "镰仓" });
  await sleep(500);
  const searchCount = await evaluate(`document.querySelectorAll('.swipe-shell').length`);
  check("home search filters", searchCount === 1, `count=${searchCount}`);

  await navigate("/settings");
  check("settings title", (await text(".page-title")) === "设置");
  await evaluate(`document.querySelector('.theme-preset--night')?.click()`);
  await sleep(500);
  const night = await evaluate(`({ preset: document.documentElement.dataset.preset, theme: document.documentElement.dataset.theme })`);
  check("night theme applies", night.preset === "night" && night.theme === "dark", JSON.stringify(night));
  await evaluate(`document.querySelector('.theme-preset--moe')?.click()`);
  await sleep(400);
  const moe = await evaluate(`({ preset: document.documentElement.dataset.preset, theme: document.documentElement.dataset.theme })`);
  check("moe theme restores", moe.preset === "moe" && moe.theme === "light", JSON.stringify(moe));
  const uploads = await evaluate(`document.querySelectorAll('.theme-upload').length`);
  check("settings shows four image slots", uploads === 4, `count=${uploads}`);

  await navigate("/editor");
  await evaluate(`document.querySelector('#note-title')?.focus()`);
  await send("Input.insertText", { text: "自动化测试笔记" });
  await evaluate(`(() => {
    const body = document.querySelector('.editor-paper');
    body.innerHTML = '<p>这是一段由端到端测试写入的正文。</p>';
    body.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '测试' }));
  })()`);
  await sleep(300);
  await evaluate(`document.querySelector('.editor-save')?.click()`);
  await sleep(1500);
  const notePath = await evaluate(`location.pathname`);
  const savedTitle = await text(".note-title");
  check("editor saves and navigates", notePath.startsWith("/note/") && savedTitle === "自动化测试笔记", `${notePath} / ${savedTitle}`);

  await navigate("/reminders");
  const stickyCount = await evaluate(`document.querySelectorAll('.sticky').length`);
  check("reminders renders cards", stickyCount === 8, `count=${stickyCount}`);
  await evaluate(`document.querySelector('.reminders-head .favorites-add')?.click()`);
  await sleep(300);
  check("reminder dialog opens", await evaluate(`document.querySelector('.dialog-layer.is-open') !== null`));
  await evaluate(`document.querySelector('.dialog-layer.is-open .dialog__close')?.click()`);

  await navigate("/favorites");
  const collectionCount = await evaluate(`document.querySelectorAll('.collection').length`);
  check("favorites renders collections", collectionCount === 3, `count=${collectionCount}`);

  await navigate("/schedule");
  const slotCount = await evaluate(`document.querySelectorAll('.slot').length`);
  check("schedule renders four periods", slotCount === 4, `count=${slotCount}`);

  await navigate("/files");
  const fileCount = await evaluate(`document.querySelectorAll('.file-card').length`);
  check("files renders imported list", fileCount === 4, `count=${fileCount}`);

  await navigate("/sync");
  const deviceCount = await evaluate(`document.querySelectorAll('.device-row').length`);
  check("sync renders devices", deviceCount === 3, `count=${deviceCount}`);
  const qrCount = await evaluate(`document.querySelectorAll('.qr-grid i').length`);
  check("sync renders QR", qrCount === 441, `count=${qrCount}`);

  const exceptions = events.filter((event) => event.method === "Runtime.exceptionThrown");
  check("no uncaught runtime exceptions", exceptions.length === 0, exceptions.map((event) => event.params.exceptionDetails.text).join("; "));
} catch (error) {
  console.error("E2E ERROR", error);
  results.push({ name: "E2E script", pass: false, detail: String(error) });
} finally {
  console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, total: results.length, results }, null, 2));
  ws.close();
}
