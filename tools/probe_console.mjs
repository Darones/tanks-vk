// Open a URL in headless Chrome, print console messages, exceptions and title.
// usage: node tools/probe_console.mjs <url> [waitMs] [w] [h]
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const url = process.argv[2];
const waitMs = Number(process.argv[3] || 15000);
const W = Number(process.argv[4] || 360), H = Number(process.argv[5] || 640);
const udd = path.join(tmpdir(), `cdp-probe-${process.pid}-${Date.now()}`);
const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new','--disable-gpu','--hide-scrollbars','--no-first-run','--no-default-browser-check','--mute-audio',
  '--remote-debugging-port=9333', `--user-data-dir=${udd}`, 'about:blank'
], { stdio:'ignore' });
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function waitHttp(u,ms){ const t0=Date.now(); while(Date.now()-t0<ms){ try{ const r=await fetch(u); if(r.ok)return r.json(); }catch(e){} await sleep(150);} throw new Error('timeout '+u); }
let ws, client;
try{
  await waitHttp('http://127.0.0.1:9333/json/version',20000);
  const t=await (await fetch('http://127.0.0.1:9333/json/new?about:blank',{method:'PUT'})).json();
  ws=new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.addEventListener('open',res);ws.addEventListener('error',rej);});
  let id=0; const pending=new Map();
  ws.addEventListener('message',ev=>{ const m=JSON.parse(ev.data);
    if(m.id&&pending.has(m.id)){ const {res,rej}=pending.get(m.id); pending.delete(m.id); m.error?rej(new Error(m.error.message)):res(m.result); return; }
    if(m.method==='Runtime.consoleAPICalled'){ console.log('[console.'+m.params.type+']', m.params.args.map(a=>a.value!==undefined?a.value:(a.description||a.type)).join(' ')); }
    if(m.method==='Runtime.exceptionThrown'){ const d=m.params.exceptionDetails; console.log('[exception]', d.text, d.exception&&d.exception.description||''); }
    if(m.method==='Log.entryAdded'){ console.log('[log.'+m.params.entry.level+']', m.params.entry.text); }
  });
  client={send(method,params={}){ return new Promise((res,rej)=>{ const mid=++id; pending.set(mid,{res,rej}); ws.send(JSON.stringify({id:mid,method,params})); }); }};
  await client.send('Runtime.enable'); await client.send('Log.enable'); await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false});
  await client.send('Page.navigate',{url});
  await sleep(waitMs);
  const r=await client.send('Runtime.evaluate',{expression:'JSON.stringify({title:document.title,box:(document.getElementById("selftest")||{}).textContent||""})',returnByValue:true});
  const v=JSON.parse(r.result.value);
  console.log('TITLE:',v.title);
  console.log('SELFTEST BOX:\n'+v.box);
  const expr=process.argv[6];
  if(expr){
    const r2=await client.send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    console.log('EVAL:', JSON.stringify(r2.result&&r2.result.value), r2.exceptionDetails?JSON.stringify(r2.exceptionDetails):'');
  }
}catch(e){ console.log('PROBE ERROR', e.message); }
finally{ try{ws&&ws.close();}catch(e){} try{chrome.kill();}catch(e){} await sleep(300); try{rmSync(udd,{recursive:true,force:true});}catch(e){} }
