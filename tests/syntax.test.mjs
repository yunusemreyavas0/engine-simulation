// Tüm kaynak dosyaları (arayüz dahil) JavaScript modülü olarak sözdizimsel olarak geçerli mi?
// (DOM kullanan dosyalar Node'da çalıştırılamaz; burada yalnızca ayrıştırılırlar.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function walk(d, out = []) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

test('src/ ve data/ altındaki tüm modüller ayrıştırılabiliyor', () => {
  const bad = [];
  for (const f of [...walk('src'), ...walk('data')]) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(f) });
    if (r.status !== 0) bad.push(`${f}: ${r.stderr.toString().split('\n').find(l => l.includes('Error')) || ''}`);
  }
  assert.deepEqual(bad, []);
});
