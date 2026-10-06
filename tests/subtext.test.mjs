import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitSub, subHtml } from '../src/core/subtext.js';
import { rich } from '../data/glossary.js';

test('alt indis: F_{çekiş} ve F_x HTML <sub> olur, etiket içlerine dokunulmaz', () => {
  assert.equal(subHtml('F_{çekiş} − F_direnç'), 'F<sub>çekiş</sub> − F<sub>direnç</sub>');
  assert.equal(subHtml('<a href="#/a_b">T_m</a>'), '<a href="#/a_b">T<sub>m</sub></a>');
  assert.equal(subHtml('e^{j120°}'), 'e<sup>j120°</sup>');
  assert.equal(subHtml('P_ATM yok'.replace('P_ATM', 'güç')), 'güç yok');
  assert.ok(rich('a = (F_çekiş − F_direnç) / m').includes('F<sub>çekiş</sub>'));
});

test('canvas için parçalara ayırma', () => {
  assert.deepEqual(splitSub('n_türbin / n_pompa'), [
    { t: 'n', sub: false }, { t: 'türbin', sub: true }, { t: ' / n', sub: false }, { t: 'pompa', sub: true }]);
  assert.deepEqual(splitSub('düz metin'), [{ t: 'düz metin', sub: false }]);
});
