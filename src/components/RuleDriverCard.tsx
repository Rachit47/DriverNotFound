import { DriverInfoCard } from './DriverInfoCard.tsx';

interface Props {
  gapM?: number;
  speedKmh?: number;
  mu?: number;
}

export function RuleDriverCard({ gapM = 18, speedKmh = 54, mu = 0.85 }: Props) {
  return <DriverInfoCard driverId="math" gapM={gapM} speedKmh={speedKmh} mu={mu} />;
}
