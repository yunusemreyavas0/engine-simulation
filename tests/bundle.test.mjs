// Paket (dist/app.bundle.js) kaynak kodla güncel mi?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildBundle } from '../tools/bundle.mjs';

test('dist/app.bundle.js güncel', () => {
  const cur = readFileSync(new URL('../dist/app.bundle.js', import.meta.url), 'utf8');
  assert.equal(cur, buildBundle(), 'Paket eski: node tools/bundle.mjs çalıştırın');
});
