// URL karma (hash) tabanlı basit yönlendirici: #/motor/14tsi gibi.

export function parseHash(hash) {
  const clean = (hash || '').replace(/^#\/?/, '');
  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  return { section: parts[0] || '', sub: parts[1] || '', parts };
}

export function onRouteChange(handler) {
  const run = () => handler(parseHash(location.hash));
  window.addEventListener('hashchange', run);
  run();
}

export function navigate(path) {
  location.hash = path.startsWith('#') ? path : `#/${path}`;
}
