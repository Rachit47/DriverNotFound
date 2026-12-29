/**
 * Pure TypeScript perturbation saliency helper (zero DOM/React imports).
 * Measures how much a policy's steering + throttle output shifts when each
 * sensor input is nudged by +/- eps. Normalized so weights sum to 1.0.
 */
export function computePerturbationSaliency(
  features: ArrayLike<number>,
  evalFn: (x: Float32Array) => readonly [number, number],
  eps = 0.14
): number[] {
  const n = 9;
  const baseVec = new Float32Array(n);
  for (let i = 0; i < n; i++) baseVec[i] = Number.isFinite(features[i]) ? features[i] : 0;

  const base = evalFn(baseVec);
  const bSteer = Number.isFinite(base[0]) ? base[0] : 0;
  const bThr = Number.isFinite(base[1]) ? base[1] : 0;

  const probe = new Float32Array(n);
  const raw = new Array<number>(n);
  let sum = 0;

  for (let i = 0; i < n; i++) {
    probe.set(baseVec);
    // Keep ray/speed/grip features inside realistic positive range during perturbation
    const step = i <= 4 || i === 5 || i === 8 ? (baseVec[i] > 0.5 ? -eps : eps) : eps;
    probe[i] = baseVec[i] + step;
    const alt = evalFn(probe);
    const aSteer = Number.isFinite(alt[0]) ? alt[0] : bSteer;
    const aThr = Number.isFinite(alt[1]) ? alt[1] : bThr;
    const mag = Math.abs(aSteer - bSteer) * 1.4 + Math.abs(aThr - bThr) * 0.9;
    // Tiny floor prevents divide-by-zero when a policy is completely saturated
    const v = Number.isFinite(mag) ? mag + 0.005 : 0.005;
    raw[i] = v;
    sum += v;
  }

  const safeSum = sum > 1e-9 ? sum : 1;
  return raw.map((v) => Number((v / safeSum).toFixed(3)));
}
