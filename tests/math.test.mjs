import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interp1, solveLinear, wrap, rpmToRadS, radSToRpm } from '../src/core/math.js';
import { fmt } from '../src/core/format.js';

test('interp1 doğrusal ara değerleme ve uçlarda sabit', () => {
  const t = [[0, 0], [10, 100], [20, 50]];
  assert.equal(interp1(t, 5), 50);
  assert.equal(interp1(t, 15), 75);
  assert.equal(interp1(t, -3), 0);
  assert.equal(interp1(t, 99), 50);
});

test('solveLinear 3x3 çözer, tekil sistemde null döner', () => {
  const x = solveLinear([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], [8, -11, -3]);
  [2, 3, -1].forEach((v, i) => assert.ok(Math.abs(x[i] - v) < 1e-9));
  assert.equal(solveLinear([[1, 2], [2, 4]], [1, 2]), null);
});

test('wrap ve birim dönüşümleri', () => {
  assert.equal(wrap(-10, 720), 710);
  assert.equal(wrap(730, 720), 10);
  assert.ok(Math.abs(radSToRpm(rpmToRadS(3000)) - 3000) < 1e-9);
});

test('Türkçe sayı biçimi', () => {
  assert.equal(fmt(1234.56, 1), '1.234,6');
  assert.equal(fmt(-5, 0), '−5');
  assert.equal(fmt(0.5, 2), '0,50');
});
