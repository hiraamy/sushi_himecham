const icons = {
  muted: ['M3 9h4l5-4v14l-5-4H3z', 'M16 9l5 6m0-6-5 6'],
  volume: ['M3 9h4l5-4v14l-5-4H3z', 'M15.5 8.5c2 2 2 5 0 7m3-10c4 3.4 4 9.6 0 13'],
  help: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M9.4 9.1a2.7 2.7 0 0 1 5.3.5c0 1.6-2.8 2.1-2.8 4.1m0 2.6v.25'],
  guests: ['M13.9 8a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0z', 'M3.9 19v-1.6a5.2 5.2 0 0 1 5.2-5.2h2.8a5.2 5.2 0 0 1 5.2 5.2V19z', 'M16 5.3a3.1 3.1 0 0 1 0 5.8m2.3 2.1a4.4 4.4 0 0 1 2.7 4.2v1.5h-1.2'],
  coin: ['M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z', 'M8.7 7.5l3.3 4.3 3.3-4.3m-3.3 4.4V17m-3-5h6m-6 2.5h6'],
  close: ['M6 6l12 12M18 6 6 18'],
  check: ['m5 12 4.3 4.5L19 7'],
  order: ['M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M7 8h10m-10 4h7'],
  nigiri: ['M3.4 12c-.4-2.5 1.4-4.6 4.2-5.7 2.8-1.1 6.3-1.5 9.2-.8 2.5.6 4.1 2.2 4.1 4.1 0 .8-.7 1.4-1.8 1.2-3.8-.8-7.2 0-10.2 1.4-2.7 1.4-4.7 2.9-5.5-.2z', 'M5 14.6c.1 2.7 2.6 4.1 6.1 3.7l5.7-.8c2.5-.3 3.9-2.6 3-5.1M8.2 7l1.6 2m2.7-3.3 1.8 2.3m2.2-2.2 1.8 2.1m-9.7 7.1.7.4m5-.6.7-.1'],
  dish: ['M3 14.6h18l-2.3 3.8H5.3z', 'M7 13.1v-1.6c0-1.5 1-2.5 2.7-2.5h2.1c1.5 0 2.6 1.1 2.6 2.5v1.6m1.7 0v-1c0-.8 1-1.5 2-1.5.9 0 1.8.6 1.8 1.5v1', 'M4 6.5 18.9 3M5.8 7.7 21 5'],
  again: ['M4.5 10A8 8 0 1 1 5.4 17m-.9-11v4.6h4.7'],
  fish: ['M7 12c2.3-3.2 4.3-4.9 7-4.9 3.4 0 5.9 2.4 8 4.9-2.1 2.5-4.7 4.9-8 4.9-2.7 0-4.8-1.7-7-4.9z', 'm7 12-5-3.8v7.6zM16 8.4c-1.1 1.5-1.4 2.1-1.4 3.6s.3 2.2 1.4 3.6m2.1-4.3.1.1']
};

export function drawIcon(canvas) {
  const drawing = icons[canvas.dataset.icon];
  if (!drawing) return;
  const size = 84;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = getComputedStyle(canvas).color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = canvas.dataset.icon === 'check' ? 2.8 : 1.65;
  if (canvas.dataset.icon === 'coin') {
    ctx.fillStyle = '#f3c46b';
    ctx.fill(new Path2D(drawing[0]));
  }
  drawing.forEach(path => ctx.stroke(new Path2D(path)));
}

export function drawPaper() {
  const tile = document.createElement('canvas');
  tile.width = 104; tile.height = 52;
  const ctx = tile.getContext('2d');
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.strokeStyle = 'rgba(146,113,69,.105)';
  ctx.lineWidth = .65;
  for (let row = -1; row <= 2; row++) {
    for (let column = -1; column <= 2; column++) {
      const x = column * 52 + (row % 2 ? 26 : 0);
      const y = row * 13 + 13;
      for (const radius of [5, 9, 13]) {
        ctx.beginPath();
        ctx.arc(x, y, radius, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  document.body.style.setProperty('--paper-wave', 'url(' + tile.toDataURL() + ')');
  document.body.style.backgroundSize = '52px 26px';
}

export function drawRice(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const shape = new Path2D('M4 25 Q1 18 7 15 Q5 10 13 10 Q15 5 22 7 Q26 2 34 5 Q40 1 47 4 Q53 1 58 5 Q66 3 67 10 Q73 12 70 17 Q75 23 68 26 Q66 31 59 29 Q55 35 48 32 Q42 38 36 34 Q30 38 25 35 Q18 39 14 34 Q7 36 7 30 Q2 30 4 25Z');
  ctx.fillStyle = '#fff5de'; ctx.fill(shape);
  ctx.strokeStyle = '#8f694b'; ctx.lineWidth = 1.35; ctx.stroke(shape);
  ctx.lineWidth = .95; ctx.strokeStyle = '#d5bb91';
  for (const [x,y] of [[9,21],[18,12],[20,26],[29,16],[35,27],[41,11],[46,21],[55,11],[60,22]]) {
    ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+1,y-4,x+5,y-4); ctx.stroke();
  }
}
