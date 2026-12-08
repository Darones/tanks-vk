// Extract inline <script> blocks from index.html and syntax-check each one.
// ASCII only: avoids PowerShell/console encoding damage.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { tmpdir } from 'node:os';

const src = readFileSync('index.html', 'utf8');
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const dir = path.join(tmpdir(), 'inline-js-check-' + process.pid);
mkdirSync(dir, { recursive: true });
let i = 0, failed = 0;
for (const m of src.matchAll(re)) {
  const attrs = m[1] || '';
  if (/\bsrc\s*=/.test(attrs)) continue;
  const code = m[2] || '';
  if (!code.trim()) continue;
  const file = path.join(dir, 'block-' + (++i) + '.js');
  writeFileSync(file, code, 'utf8');
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    console.log('OK   block ' + i + ' (' + code.length + ' chars)');
  } catch (e) {
    failed++;
    console.log('FAIL block ' + i);
    console.log(String(e.stderr || e.message));
  }
}
rmSync(dir, { recursive: true, force: true });
console.log(failed ? 'RESULT: FAIL' : 'RESULT: PASS (' + i + ' block(s))');
process.exitCode = failed ? 1 : 0;
