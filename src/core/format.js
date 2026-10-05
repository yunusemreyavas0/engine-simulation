// Türkçe sayı biçimlendirme (ondalık ayırıcı virgül, binlik ayırıcı nokta).

export function fmt(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  const s = Math.abs(value).toFixed(digits);
  const [int, dec] = s.split('.');
  const intGrouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 && Number(s) !== 0 ? '−' : '';
  return sign + intGrouped + (dec ? ',' + dec : '');
}

// Oran gösterimi: 3,77:1
export function fmtRatio(r, digits = 2) {
  return `${fmt(r, digits)}:1`;
}
