/**
 * Pure <canvas> PNG export for End-of-Chapter Share Cards (§9) — Direction A NH Signboard style.
 * Kerb yellow #f2b705 appears strictly as road art only.
 */
export function downloadChapterCardPng(params: {
  chapterNum: number;
  chapterTitle: string;
  unitsDone: number;
  totalUnits: number;
  learnerName?: string;
}): void {
  const w = 960;
  const h = 504;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Matte NH tarmac background
  ctx.fillStyle = '#1f252b';
  ctx.fillRect(0, 0, w, h);

  // Subtle NH road kerb strip at bottom (road art only!)
  const kw = 40;
  for (let x = 0; x < w; x += kw) {
    ctx.fillStyle = (x / kw) % 2 === 0 ? '#f2b705' : '#14181c';
    ctx.fillRect(x, h - 18, kw, 18);
  }
  ctx.strokeStyle = '#eef2f5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h - 22);
  ctx.lineTo(w, h - 22);
  ctx.stroke();

  // Emerald NH Signboard frame
  ctx.fillStyle = '#0c6b45';
  ctx.strokeStyle = '#eef2f5';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(56, 56, w - 112, h - 128, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e6f5ee';
  ctx.font = '700 22px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`DRIVERNOTFOUND  ·  CHAPTER ${params.chapterNum} OF 5`, 104, 128);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(params.chapterTitle.slice(0, 32), 104, 210);

  ctx.fillStyle = '#eaf4ef';
  ctx.font = '600 28px ui-monospace, monospace';
  ctx.fillText(`${params.unitsDone} of ${params.totalUnits} lessons completed`, 104, 276);

  if (params.learnerName) {
    ctx.fillStyle = '#d1fae5';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Learner: ${params.learnerName}`, 104, 328);
  }

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 18px ui-monospace, monospace';
  ctx.fillText('https://drivernotfound.vercel.app/', 104, 386);

  const a = document.createElement('a');
  a.download = `DriverNotFound-Chapter-${params.chapterNum}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
