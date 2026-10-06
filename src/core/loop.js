// Tek animasyon döngüsü. Etkin sayfanın update(dt) ve draw() yöntemlerini çağırır.

let active = null;
let last = 0;
let running = false;

export function setActivePage(page) {
  active = page;
  last = 0;
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
}

function frame(t) {
  const dt = last ? Math.min((t - last) / 1000, 0.1) : 0; // sekme geri gelince büyük sıçrama olmasın
  last = t;
  if (active) {
    try {
      if (active.update) active.update(dt);
      if (active.draw) active.draw(dt);
    } catch (err) {
      console.error(err);
      active = null; // sonsuz hata döngüsünü engelle
    }
  }
  requestAnimationFrame(frame);
}
