// 极简 CDP 客户端：开标签页、等加载、执行表达式。用于本地调试游戏逻辑。
const CDP = 'http://127.0.0.1:9223';

async function wsUrl() {
  const r = await fetch(`${CDP}/json/version`);
  const j = await r.json();
  return j.webSocketDebuggerUrl;
}

export async function withPage(url, fn, { waitMs = 1500 } = {}) {
  const ws = new WebSocket(await wsUrl());
  const pending = new Map();
  let id = 0;
  let sessionId = null;
  const send = (method, params = {}, sid = sessionId) =>
    new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params, sessionId: sid ?? undefined }));
    });

  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, null);
  const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }, null);
  sessionId = sid;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, waitMs));

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) return { error: res.exceptionDetails.exception?.description ?? 'exception' };
    return res.result?.value;
  };

  try {
    return await fn({ evaluate, send, targetId });
  } finally {
    await send('Target.closeTarget', { targetId }, null).catch(() => {});
    ws.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.argv[2] ?? 'http://127.0.0.1:8099/';
  const expr = process.argv[3] ?? 'document.title';
  const out = await withPage(url, ({ evaluate }) => evaluate(expr));
  console.log(JSON.stringify(out, null, 2));
}
