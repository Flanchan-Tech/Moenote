import fs from "node:fs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openPage(port, url) {
  const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: "PUT" }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let byId = 1;
  const pending = new Map();
  const events = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method) events.push(message);
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const send = (method, params = {}) => {
    const id = byId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  };
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result?.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
  await send("Page.navigate", { url });
  await sleep(1800);
  return { ws, send, evaluate, events };
}

const results = [];
function check(name, pass, detail = "") {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
}

try {
  const a = await openPage(9222, "http://localhost:3000/sync");
  const codeBefore = await a.evaluate(`document.querySelector('.lan-code')?.textContent || ''`);
  if (!codeBefore) {
    await a.evaluate(`document.querySelector('.sync-hero__actions .btn-primary')?.click()`);
  }
  await sleep(1800);
  const roomCode = await a.evaluate(`document.querySelector('.lan-code')?.textContent?.trim() || ''`);
  check("device A creates room", /^\d{6}$/.test(roomCode), `code=${roomCode}`);
  const aPeers = await a.evaluate(`document.querySelectorAll('.device-row').length`);
  check("device A sees itself in room", aPeers >= 1, `peers=${aPeers}`);

  const b = await openPage(9223, `http://localhost:3000/sync?room=${roomCode}`);
  const prefilled = await b.evaluate(`document.querySelector('.lan-code-input')?.value || ''`);
  check("invite link prefills code", prefilled === roomCode, `value=${prefilled}`);
  await b.evaluate(`document.querySelector('.lan-code-row .btn-soft')?.click()`);
  await sleep(1800);
  const bCode = await b.evaluate(`document.querySelector('.lan-code')?.textContent?.trim() || ''`);
  check("device B joins room", bCode === roomCode, `code=${bCode}`);
  const bPeers = await b.evaluate(`document.querySelectorAll('.device-row').length`);
  check("device B sees two peers", bPeers >= 2, `peers=${bPeers}`);
  await sleep(600);
  const aPeersAfter = await a.evaluate(`document.querySelectorAll('.device-row').length`);
  check("device A sees two peers", aPeersAfter >= 2, `peers=${aPeersAfter}`);

  // Client-side navigation is important: it keeps the in-memory room and
  // provider alive. A full reload would reconnect via localStorage in a normal
  // browser, but the headless test browser blocks storage.
  await a.evaluate(`document.querySelector('.avatar-btn')?.click()`);
  await sleep(350);
  await a.evaluate(`document.querySelector('.drawer__nav-item[href="/"]')?.click()`);
  await sleep(1000);
  await a.evaluate(`document.querySelector('.fab')?.click()`);
  await sleep(1400);
  await a.evaluate(`document.querySelector('#note-title')?.focus()`);
  await a.send("Input.insertText", { text: "局域网同步测试笔记" });
  await a.evaluate(`(() => {
    const body = document.querySelector('#editor-content');
    body.innerHTML = '<p>这条笔记应该从 A 同步到 B。</p>';
    body.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '同步' }));
  })()`);
  await a.evaluate(`document.querySelector('.editor-save')?.click()`);
  await sleep(2600);

  const bCount = await b.evaluate(`document.querySelectorAll('.sync-stat strong')[0]?.textContent || ''`);
  check("B sync page notes count updates", bCount === "7", `count=${bCount}`);
  const bRoom = await b.evaluate(`document.querySelector('.lan-code')?.textContent?.trim() || ''`);
  check("B still shows the shared room", bRoom === roomCode, `code=${bRoom}`);

  const exceptions = [...a.events, ...b.events].filter((event) => event.method === "Runtime.exceptionThrown");
  check("no uncaught exceptions in either page", exceptions.length === 0, exceptions.map((event) => event.params.exceptionDetails.text).join("; "));

  const shot = await b.send("Page.captureScreenshot", { format: "jpeg", quality: 88, captureBeyondViewport: false });
  fs.writeFileSync("D:/萌记-Moenote/app/sync-lan-result.jpg", Buffer.from(shot.data, "base64"));
  console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, total: results.length, results }, null, 2));
  a.ws.close();
  b.ws.close();
} catch (error) {
  console.error("SYNC E2E ERROR", error);
  console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, total: results.length, results }, null, 2));
}
