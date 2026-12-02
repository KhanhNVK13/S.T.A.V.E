export interface TrackLoadTiming {
  instrument: string | null;
  sampled: boolean;
  ms: number;
}

const timings = new Map<string, TrackLoadTiming>();
const listeners = new Set<() => void>();
let version = 0;

export function recordTrackLoad(trackId: string, timing: TrackLoadTiming): void {
  timings.set(trackId, timing);
  version += 1;
  for (const listener of listeners) listener();
}

export function getTrackLoad(trackId: string): TrackLoadTiming | undefined {
  return timings.get(trackId);
}

export function subscribeTrackLoads(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function trackLoadsVersion(): number {
  return version;
}
