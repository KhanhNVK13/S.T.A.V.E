import { describe, expect, it, vi } from "vitest";
import { getTrackLoad, recordTrackLoad, subscribeTrackLoads, trackLoadsVersion } from "./sample-load-timing";

describe("FE-DEV-02 sample load timing store", () => {
  it("UTCID01 records a load and notifies subscribers", () => {
    const listener = vi.fn();
    const stop = subscribeTrackLoads(listener);
    const before = trackLoadsVersion();
    recordTrackLoad("t1", { instrument: "Violin", sampled: true, ms: 120 });
    expect(getTrackLoad("t1")).toEqual({ instrument: "Violin", sampled: true, ms: 120 });
    expect(trackLoadsVersion()).toBe(before + 1);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    recordTrackLoad("t1", { instrument: "Violin", sampled: true, ms: 80 });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
