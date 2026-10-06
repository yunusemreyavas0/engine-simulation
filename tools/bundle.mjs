// Bağımlılıksız mini paketleyici.
// src/main.js'ten başlayarak tüm göreli ES modüllerini tek bir klasik betiğe (dist/app.bundle.js)
// dönüştürür. Böylece index.html, file:// altında (çift tıklama) da çalışır.
// Desteklenen sözdizimi (proje kuralı):
//   import { a, b as c } from './x.js';   import * as X from './x.js';
//   export function / export async function / export class / export const|let
//   export { a, b };
// Kullanım: node tools/bundle.mjs           (dosyayı yazar)
//           node tools/bundle.mjs --check   (güncel değilse 1 ile çıkar)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRY = 'src/main.js';
const OUT = 'dist/app.bundle.js';

function transform(id, code) {
  const deps = [];
  const exportNames = [];
  const fromDir = posix.dirname(id);

  // import { a, b as c } from './x.js';
  code = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/gm, (m, names, spec) => {
    const depId = posix.normalize(posix.join(fromDir, spec));
    deps.push(depId);
    const parts = names.split(',').map(s => s.trim()).filter(Boolean)
      .map(s => s.replace(/\s+as\s+/, ': '));
    return `const { ${parts.join(', ')} } = __require(${JSON.stringify(depId)});`;
  });
  // import * as X from './x.js';
  code = code.replace(/^\s*import\s*\*\s*as\s+(\w+)\s+from\s*['"]([^'"]+)['"];?/gm, (m, name, spec) => {
    const depId = posix.normalize(posix.join(fromDir, spec));
    deps.push(depId);
    return `const ${name} = __require(${JSON.stringify(depId)});`;
  });
  // import './x.js';
  code = code.replace(/^\s*import\s*['"]([^'"]+)['"];?/gm, (m, spec) => {
    const depId = posix.normalize(posix.join(fromDir, spec));
    deps.push(depId);
    return `__require(${JSON.stringify(depId)});`;
  });
  if (/^\s*import\s/m.test(code)) throw new Error(`${id}: desteklenmeyen import sözdizimi`);

  code = code.replace(/^export\s+((?:async\s+)?function\*?|class)\s+(\w+)/gm, (m, kw, name) => {
    exportNames.push(name);
    return `${kw} ${name}`;
  });
  code = code.replace(/^export\s+(const|let|var)\s+(\w+)/gm, (m, kw, name) => {
    exportNames.push(name);
    return `${kw} ${name}`;
  });
  code = code.replace(/^export\s+(const|let|var)\s+\{([^}]*)\}/gm, () => {
    throw new Error(`${id}: export const { } desteklenmez`);
  });
  // Hazır (küçültülmüş) üçüncü taraf dosyaları: dosya sonundaki satır içi export{...}
  if (id.startsWith('src/vendor/')) {
    code = code.replace(/export\s*\{([^}]*)\}\s*;?\s*$/, (m, names) => {
      names.split(',').map(s => s.trim()).filter(Boolean).forEach(n => {
        const mm = n.split(/\s+as\s+/);
        exportNames.push(mm.length === 2 ? `${mm[1]}:${mm[0]}` : n);
      });
      return '';
    });
  }
  code = code.replace(/^export\s*\{([^}]*)\};?/gm, (m, names) => {
    names.split(',').map(s => s.trim()).filter(Boolean).forEach(n => {
      const mm = n.split(/\s+as\s+/);
      exportNames.push(mm.length === 2 ? `${mm[1]}:${mm[0]}` : n);
    });
    return '';
  });
  if (/^export\s/m.test(code)) throw new Error(`${id}: desteklenmeyen export sözdizimi (export default?)`);

  const assigns = exportNames.map(n => {
    const [pub, loc] = n.includes(':') ? n.split(':') : [n, n];
    return `Object.defineProperty(__exports, ${JSON.stringify(pub)}, { enumerable: true, get: () => ${loc} });`;
  }).join('\n');

  return { deps, code: `${assigns}\n${code}` };
}

export function buildBundle() {
  const modules = new Map();
  const order = [];
  const visit = (id, stack) => {
    if (modules.has(id)) return;
    if (stack.includes(id)) throw new Error(`Döngüsel import: ${[...stack, id].join(' -> ')}`);
    const abs = resolve(ROOT, id);
    if (!existsSync(abs)) throw new Error(`Bulunamadı: ${id} (${stack[stack.length - 1]} içinden)`);
    const src = readFileSync(abs, 'utf8');
    const t = transform(id, src);
    modules.set(id, t);
    t.deps.forEach(d => visit(d, [...stack, id]));
    order.push(id);
  };
  visit(ENTRY, []);

  let out = '// OTOMATİK ÜRETİLDİ — elle düzenlemeyin. Kaynak: src/ ve data/. Yenilemek için: node tools/bundle.mjs\n';
  out += '(function () {\n"use strict";\nconst __defs = {};\nconst __cache = {};\n';
  out += 'function __require(id) {\n  if (__cache[id]) return __cache[id];\n  const ex = {};\n  __cache[id] = ex;\n  __defs[id](ex, __require);\n  return ex;\n}\n';
  for (const id of order) {
    out += `__defs[${JSON.stringify(id)}] = function (__exports, __require) {\n${modules.get(id).code}\n};\n`;
  }
  out += `__require(${JSON.stringify(ENTRY)});\n})();\n`;
  return out;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const out = buildBundle();
  const outPath = resolve(ROOT, OUT);
  if (process.argv.includes('--check')) {
    const cur = existsSync(outPath) ? readFileSync(outPath, 'utf8') : '';
    if (cur !== out) { console.error('dist/app.bundle.js güncel değil. node tools/bundle.mjs çalıştırın.'); process.exit(1); }
    console.log('Paket güncel.');
  } else {
    writeFileSync(outPath, out);
    console.log(`Yazıldı: ${OUT} (${(out.length / 1024).toFixed(1)} KB)`);
  }
}
