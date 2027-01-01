import type { BenchmarkSummary } from '../core/types.ts';
import type { NotebookEntry } from '../storage/localVault.ts';

export interface SafetyCaseInput {
  learnerName: string;
  completedUnitsCount: number;
  missionStarsTotal: number;
  hasCloneModel: boolean;
  hasNeatChampion: boolean;
  hasPpoModel: boolean;
  recordedSessionsCount: number;
  summaries: BenchmarkSummary[];
  notebookEntries: NotebookEntry[];
  generatedAtIso?: string;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean, self-contained HTML Autonomy Engineering & Safety Case Report
 * with crisp @media print CSS for 1-click vector PDF export (zero heavy PDF bundle bloat).
 * Enforces honest engineering phrasing automatically.
 */
export function buildSafetyCaseReportHtml(input: SafetyCaseInput): string {
  const dateStr = (input.generatedAtIso ?? new Date().toISOString()).slice(0, 10);
  const topSummary = [...input.summaries].sort((a, b) => b.survivalRatePct - a.survivalRatePct)[0];
  const totalTested = topSummary?.totalSeeds ?? 0;
  const survivedCount = topSummary ? Math.round((topSummary.survivalRatePct / 100) * totalTested) : 0;

  const honestHeadline = topSummary
    ? `Passed ${survivedCount} of ${totalTested} simulated scenarios (${topSummary.survivalRatePct.toFixed(1)}% survival; 95% Wilson CI: ${topSummary.survivalCi95 ? `${topSummary.survivalCi95.lowPct}%–${topSummary.survivalCi95.highPct}%` : 'n/a'}). Not certified for real-world roads.`
    : 'No 100-Road Exam run recorded yet. Run a live benchmark in /exam to populate quantitative safety margins. Not certified for real-world roads.';

  const tableRows = input.summaries.length > 0
    ? input.summaries
        .map(
          (s) => `
          <tr>
            <td><strong>${escHtml(s.policy.toUpperCase())}</strong></td>
            <td>${s.survivalRatePct.toFixed(1)}%${s.survivalCi95 ? `<br><small>${s.survivalCi95.lowPct}–${s.survivalCi95.highPct}%</small>` : ''}</td>
            <td>${s.completionRatePct.toFixed(1)}%</td>
            <td>${s.avgSpeedKmh.toFixed(1)} km/h</td>
            <td>${s.avgRmsJerk.toFixed(2)} m/s³</td>
            <td>${(s.excessiveStopPct ?? 0).toFixed(1)}%</td>
            <td>${s.medianMinTtc !== null ? `${s.medianMinTtc.toFixed(2)} s` : 'No conflicts'}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="7">No benchmark runs attached yet.</td></tr>';

  const weakWeather = topSummary?.weatherBreakdown
    ? Object.entries(topSummary.weatherBreakdown)
        .map(([w, st]) => `<li><strong>${escHtml(w)}:</strong> ${st.survivalPct.toFixed(1)}% survival (${st.total} seeds)</li>`)
        .join('')
    : '<li>Run the Exam to collect weather breakdowns (dry, wet, fog, monsoon).</li>';

  const notebookHtml = input.notebookEntries.length > 0
    ? input.notebookEntries
        .slice(0, 8)
        .map(
          (n) => `<li><strong>${escHtml(n.title)}</strong> (${escHtml(n.policy)}, Seed #${n.seed}): ${escHtml(n.observation || n.conclusion || 'Logged experiment.')}</li>`
        )
        .join('')
    : '<li>No notebook experiments logged yet.</li>';

  const provenance = [
    `Academy Progress: ${input.completedUnitsCount}/35 units · ${input.missionStarsTotal}/30 mission stars`,
    `Clone Lab MLP: ${input.hasCloneModel ? 'Trained & saved locally' : 'Default baseline'} (${input.recordedSessionsCount} human recorded sessions)`,
    `NEAT Brain: ${input.hasNeatChampion ? 'Evolved champion saved' : 'Starter acyclic champion'}`,
    `RL Slot: ${input.hasPpoModel ? 'Trained Browser PPO checkpoint saved' : 'Risk-Aware Heuristic baseline (no PPO checkpoint trained)'}`,
  ];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>DriverNotFound — Autonomy Safety Case Report (${escHtml(dateStr)})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif; color: #111827; max-width: 860px; margin: 0 auto; padding: 32px 24px; line-height: 1.55; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    h2 { font-size: 16px; margin: 24px 0 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; }
    .meta { color: #4b5563; font-size: 13px; margin-bottom: 16px; }
    .callout { background: #fef3c7; border-left: 4px solid #d97706; padding: 12px 14px; font-size: 13.5px; margin: 14px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin: 10px 0; }
    th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; }
    small { color: #6b7280; }
    .print-bar { margin-bottom: 18px; }
    button { background: #111827; color: #fff; border: 0; padding: 8px 14px; border-radius: 5px; cursor: pointer; font-weight: 600; }
    @media print { .print-bar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar"><button onclick="window.print()">Print / Save as Vector PDF</button></div>
  <h1>Autonomy Engineering &amp; Safety Case Report</h1>
  <div class="meta">Learner: <strong>${escHtml(input.learnerName)}</strong> · Generated: ${escHtml(dateStr)} · Tool: DriverNotFound 3.0 (Browser-Native)</div>

  <div class="callout"><strong>Honest Verification Statement:</strong> ${escHtml(honestHeadline)}</div>

  <h2>1. Model &amp; Dataset Provenance</h2>
  <ul>${provenance.map((line) => `<li>${escHtml(line)}</li>`).join('')}</ul>

  <h2>2. Simulated Zero-Shot Exam Summary</h2>
  <table>
    <thead><tr><th>Policy</th><th>Survival % (95% CI)</th><th>Completion %</th><th>Avg Speed</th><th>RMS Jerk</th><th>Excessive Stop %</th><th>Med Min TTC</th></tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
  <p style="font-size:12px;color:#4b5563;">Simulated results apply strictly to the tested seeded Indian-corridor distribution and never prove real-world road safety.</p>

  <h2>3. Operational Design Domain (ODD) &amp; Weather Breakdown</h2>
  <p>Nominal simulated ODD: grip μ ≥ 0.45, visibility ≥ 25 m, speed ≤ 110 km/h, Indian Left-Hand Traffic (LHT) multi-lane corridors.</p>
  <ul>${weakWeather}</ul>

  <h2>4. Known SOTIF Weaknesses &amp; Limitations</h2>
  <ul>
    <li>Camera-based detections degrade sharply under heavy fog/glare unless fused with Radar and LiDAR via Kalman2D.</li>
    <li>Tall buses and stalled trucks cast geometric occlusion shadows requiring conservative speed caps.</li>
    <li>2D kinematic bicycle + isotropic friction-circle physics simplify real 3D suspension load transfer and tyre slip curves.</li>
  </ul>

  <h2>5. Engineering Notebook Highlights</h2>
  <ul>${notebookHtml}</ul>
</body>
</html>`;
}

export function downloadSafetyCaseReport(input: SafetyCaseInput): void {
  const html = buildSafetyCaseReportHtml(input);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DriverNotFound-Safety-Case-${new Date().toISOString().slice(0, 10)}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
