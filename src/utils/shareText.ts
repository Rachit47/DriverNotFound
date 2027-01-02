/**
 * Pure share-text and URL builders for §9 Share & Return.
 */
import { encodeReplayParams, type ReplayUrlParams } from './urlCodec.ts';

export interface DailyShareInput {
  dayNum: number;
  outcomeLine: string;
  stars: number;
  url: string;
}

export function formatDailyShareText(input: DailyShareInput): string {
  const s = Math.max(0, Math.min(3, Math.round(input.stars)));
  return `Day ${input.dayNum} | ${input.outcomeLine} | ${s} of 3 stars — ${input.url}`;
}

export function formatBeatMyRoadUrl(origin: string, params: ReplayUrlParams): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/play${encodeReplayParams(params)}`;
}

export function formatChapterShareText(params: {
  chapterNum: number;
  chapterTitle: string;
  unitsDone: number;
  totalUnits: number;
  url: string;
}): string {
  return `DriverNotFound · Chapter ${params.chapterNum} (${params.chapterTitle}) | ${params.unitsDone} of ${params.totalUnits} lessons done — ${params.url}`;
}

export function formatMissionShareText(params: {
  missionName: string;
  stars: number;
  driverName: string;
  url?: string;
}): string {
  const s = Math.max(0, Math.min(3, Math.round(params.stars)));
  const url = params.url ?? 'https://drivernotfound.vercel.app/';
  return `I passed "${params.missionName}" with ${s}/3 stars using ${params.driverName} on DriverNotFound! ${url}`;
}
