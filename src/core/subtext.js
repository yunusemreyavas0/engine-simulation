// Alt indis yazımı: "F_{çekiş}" veya "F_x" → F + alt indis.
// HTML için <sub>, canvas için küçük ve aşağı kaydırılmış metin üretilir.

const LETTER = 'A-Za-zçğıöşüÇĞİÖŞÜλμηωθτΔαβεπρφψ';
const RE = new RegExp(`([${LETTER}0-9)\\]])_(?:\\{([^}]+)\\}|([${LETTER}0-9]+))`, 'g');

// Metni parçalara ayırır: [{ t: 'F', sub: false }, { t: 'çekiş', sub: true }, ...]
export function splitSub(str) {
  const out = [];
  let last = 0;
  RE.lastIndex = 0;
  let m;
  while ((m = RE.exec(str))) {
    const head = str.slice(last, m.index + m[1].length);
    if (head) out.push({ t: head, sub: false });
    out.push({ t: m[2] ?? m[3], sub: true });
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push({ t: str.slice(last), sub: false });
  return out;
}

// HTML metnindeki alt indis işaretlerini <sub> etiketine çevirir (etiket içlerine dokunmaz).
export function subHtml(html) {
  return html.split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part
    : part.replace(RE, (m, a, b, c) => `${a}<sub>${b ?? c}</sub>`).replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>'))).join('');
}

// Canvas'a alt indisli metin yazar. ctx.textAlign ('left' | 'center' | 'right') dikkate alınır.
export function fillTextSub(ctx, str, x, y) {
  const parts = splitSub(String(str));
  if (parts.length <= 1) { ctx.fillText(str, x, y); return; }
  const font = ctx.font;
  const size = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [0, 12])[1]);
  const subFont = font.replace(/(\d+(?:\.\d+)?)px/, `${Math.round(size * 0.72)}px`);
  const widths = parts.map(p => { ctx.font = p.sub ? subFont : font; return ctx.measureText(p.t).width; });
  const total = widths.reduce((a, b) => a + b, 0);
  const align = ctx.textAlign;
  let cx = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  ctx.textAlign = 'left';
  parts.forEach((p, i) => {
    ctx.font = p.sub ? subFont : font;
    ctx.fillText(p.t, cx, p.sub ? y + size * 0.28 : y);
    cx += widths[i];
  });
  ctx.font = font;
  ctx.textAlign = align;
}
