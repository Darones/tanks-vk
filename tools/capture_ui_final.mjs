// Capture UI screens at 360x640 and 1440x810 via tools/shoot.mjs.
// usage: node tools/capture_ui_final.mjs [outDir] [w,h ...]
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:8124/tools/shot-harness.html';
const out = process.argv[2] || 'shots/ui-final';
mkdirSync(out, { recursive: true });

const sizes = (process.argv[3] || '360x640,1440x810').split(',').map(s => s.split('x').map(Number));

// name -> query string (screen scenario + extras)
const shots = [
  ['welcome', 'screen=welcome'],
  ['map', 'screen=map'],
  ['mapcard', 'screen=mapcard'],
  ['shop', 'screen=shop'],
  ['shopmid', 'screen=shopmid'],
  ['shopequip', 'screen=shopequip'],
  ['ach', 'screen=ach'],
  ['settings', 'screen=settings'],
  ['sound', 'screen=sound'],
  ['daily', 'screen=daily'],
  ['buycoins', 'screen=buycoins'],
  ['hud', 'screen=hud12'],
  ['fail', 'screen=fail'],
  ['result', 'screen=sectorDone'],
  ['scene', 'screen=sceneintro'],
  ['victory', 'screen=victory'],
  ['toast', 'screen=toast'],
  ['exitconfirm', 'screen=exitconfirm'],
  ['boss', 'screen=boss9'],
  ['train', 'screen=trainboss'],
];

let n = 0;
for (const [name, qs] of shots) {
  for (const [w, h] of sizes) {
    const file = `${out}/${name}-${w}x${h}.png`;
    const args = ['tools/shoot.mjs', CHROME, '9222', `${BASE}?w=${w}&h=${h}&${qs}`, file, String(w), String(h), '90000', '0', '450'];
    const t0 = Date.now();
    try {
      const r = execFileSync(process.execPath, args, { encoding: 'utf8' });
      const j = JSON.parse(r.trim().split('\n').pop());
      console.log(`${name} ${w}x${h} ok ${Date.now() - t0}ms ${j.title}`);
      n++;
    } catch (e) {
      console.log(`${name} ${w}x${h} FAIL ${String(e.stdout || e.message).slice(0, 400)}`);
    }
  }
}
console.log('done ' + n);
