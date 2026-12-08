// Screenshot runner for tools/shot-harness.html using headless Chrome over CDP.
// Real time (no --virtual-time-budget): that flag starves the harness page's timers
// once the game's rAF loop starts, so battle screens never settled.
//
// usage: node tools/shoot.mjs "<chrome.exe>" <port> <url> <out.png> <w> <h> [timeoutMs] [touch] [settleMs] [dsf]
// dsf (deviceScaleFactor) defaults to 1; dsf=2 turns a 360x640 window into a 720x1280 file.

import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [chromePath, portArg, url, outFile, wArg, hArg, toArg, touchArg, settleArg, dsfArg] = process.argv.slice(2);
const port = Number(portArg || 9222);
const W = Number(wArg || 360), H = Number(hArg || 640);
const timeoutMs = Number(toArg || 60000);
const DSF = Number(dsfArg || 1) || 1;
const udd = path.join(tmpdir(), `cdp-shot-${process.pid}-${Date.now()}`);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function wsConnect(wsUrl){
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map(); let id = 0; const events = [];
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if(msg.id && pending.has(msg.id)){
        const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if(msg.method){ events.push(msg); }
    });
    ws.addEventListener('open', () => resolve({
      send(method, params={}){
        const mid = ++id;
        return new Promise((res, rej) => { pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params })); });
      },
      close(){ try { ws.close(); } catch(e){} },
    }));
    ws.addEventListener('error', e => reject(new Error('ws error')));
  });
}

async function waitHttp(u, ms){
  const t0 = Date.now();
  while(Date.now() - t0 < ms){
    try { const r = await fetch(u); if(r.ok) return await r.json(); } catch(e){}
    await sleep(150);
  }
  throw new Error('timeout waiting for ' + u);
}

const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', ...(process.env.HIDE_SB === '0' ? [] : ['--hide-scrollbars']), '--no-first-run',
  '--no-default-browser-check', '--mute-audio',
  `--remote-debugging-port=${port}`, `--user-data-dir=${udd}`, 'about:blank',
], { stdio: 'ignore' });

let client, targetId, fatal = null;
try {
  await waitHttp(`http://127.0.0.1:${port}/json/version`, 25000);
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  targetId = t.id;
  client = await wsConnect(t.webSocketDebuggerUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DSF, mobile: false });
  if(touchArg === '1'){
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }

  await client.send('Page.navigate', { url });

  const t0 = Date.now();
  let title = '', hlog = '';
  while(Date.now() - t0 < timeoutMs){
    const r = await client.send('Runtime.evaluate', {
      expression: `JSON.stringify({t:document.title, h:(document.getElementById('hlog')||{}).textContent||''})`,
      returnByValue: true,
    });
    const v = JSON.parse(r.result.value);
    title = v.t; hlog = v.h;
    if(/^(READY|ERROR):/.test(title)) break;
    await sleep(200);
  }
  // let the last paint settle
  await sleep(Number(settleArg || 400));

  // optional cleanup/staging JS (SHOT_EVAL), runs on the harness page after READY
  if(process.env.SHOT_EVAL){
    const r = await client.send('Runtime.evaluate', { expression: process.env.SHOT_EVAL, returnByValue: true });
    if(r.exceptionDetails) throw new Error('SHOT_EVAL failed: ' + JSON.stringify(r.exceptionDetails.exception&&r.exceptionDetails.exception.description||r.exceptionDetails.text));
    await sleep(Number(process.env.SHOT_EVAL_SETTLE || 300));
  }

  const shot = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, Buffer.from(shot.data, 'base64'));

  const state = { url, file: outFile, title, hlog };
  if(!/^READY:/.test(title)) process.exitCode = 3;
  console.log(JSON.stringify(state));
} catch (e) {
  fatal = e;
  console.log(JSON.stringify({ url, file: outFile, error: String(e && e.message || e) }));
  process.exitCode = 2;
} finally {
  try { client && client.close(); } catch(e){}
  if(targetId){ try { await fetch(`http://127.0.0.1:${port}/json/close/${targetId}`); } catch(e){} }
  try { chrome.kill(); } catch(e){}
  await sleep(400);
  try { rmSync(udd, { recursive: true, force: true }); } catch(e){}
}
