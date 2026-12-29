/**
 * Client-side PNG Licence Certificate Generator (zero backend).
 */
export function downloadLicencePng(params: {
  learnerName: string;
  unitsDone: number;
  totalUnits: number;
  missionStars: number;
  dateStr?: string;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1120;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Obsidian carbon drafting surface
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Architectural hairline grid
  ctx.strokeStyle = 'rgba(148,163,184,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Machined frame & corner registration ticks
  ctx.fillStyle = '#0c131f';
  ctx.strokeStyle = 'rgba(148,163,184,0.38)';
  ctx.lineWidth = 2;
  ctx.fillRect(42, 42, canvas.width - 84, canvas.height - 84);
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

  const ticks = [
    [42, 42, 1, 1],
    [canvas.width - 42, 42, -1, 1],
    [42, canvas.height - 42, 1, -1],
    [canvas.width - 42, canvas.height - 42, -1, -1],
  ];
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  for (const [tx, ty, sx, sy] of ticks) {
    ctx.beginPath();
    ctx.moveTo(tx, ty + sy * 24);
    ctx.lineTo(tx, ty);
    ctx.lineTo(tx + sx * 24, ty);
    ctx.stroke();
  }

  // Header badge
  ctx.fillStyle = 'rgba(56,189,248,0.14)';
  ctx.fillRect(88, 92, 68, 68);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(88, 92, 68, 68);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 26px ui-monospace, monospace';
  ctx.fillText('404', 96, 136);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '600 16px ui-monospace, monospace';
  ctx.fillText('AUTONOMOUS DRIVING ACADEMY · PROVISIONAL & CHIEF LICENCE', 180, 114);

  ctx.fillStyle = '#eef3fa';
  ctx.font = '700 42px system-ui, sans-serif';
  ctx.fillText('DriverNotFound', 180, 158);

  // Certified bearer
  ctx.fillStyle = '#9fb0c7';
  ctx.font = '500 18px ui-monospace, monospace';
  ctx.fillText('ISSUED TO CHIEF AUTONOMY ENGINEER', 88, 250);

  ctx.fillStyle = '#eef3fa';
  ctx.font = '700 54px system-ui, sans-serif';
  ctx.fillText(params.learnerName || 'Cadet Unit-404', 88, 314);

  // Divider
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, 348);
  ctx.lineTo(canvas.width - 88, 348);
  ctx.stroke();

  // Metrics strip
  const stats = [
    ['ACADEMY UNITS', `${params.unitsDone} / ${params.totalUnits}`, '#38bdf8'],
    ['MISSION STARS', `${params.missionStars} / 30 ★`, '#f59e0b'],
    ['TEST VEHICLE', 'UNIT 404', '#34d399'],
    ['ISSUED DATE', params.dateStr ?? new Date().toISOString().slice(0, 10), '#a78bfa'],
  ];
  stats.forEach(([k, v, col], idx) => {
    const bx = 88 + idx * 240;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(bx, 382, 218, 92);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.strokeRect(bx, 382, 218, 92);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillText(k, bx + 16, 412);
    ctx.fillStyle = col;
    ctx.font = '700 24px ui-monospace, monospace';
    ctx.fillText(v, bx + 16, 452);
  });

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 15px ui-monospace, monospace';
  ctx.fillText('Signed: Professor Easimov  ·  100% Browser-Native Simulation  ·  Zero Backend', 88, 536);

  const link = document.createElement('a');
  link.download = `DriverNotFound-Licence-${(params.learnerName || 'Unit404').replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
