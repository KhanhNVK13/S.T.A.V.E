import { describe, expect, it } from "vitest";
import { GM_INSTRUMENTS } from "@stave/shared-types";
import { getInstrumentSamplerOptions, hasInstrumentSamples } from "./instrument-samples";

describe("FE-INS-03 hasInstrumentSamples", () => {
  it("UTCID01 an instrument with a bundled sample set is reported as sampled", () => {
    expect(hasInstrumentSamples("Acoustic Grand Piano")).toBe(true);
    expect(hasInstrumentSamples("Alto Sax")).toBe(true);
  });

  it("UTCID02 an instrument without samples is reported as synthesized", () => {
    expect(hasInstrumentSamples("Electric Piano 1")).toBe(false);
    expect(hasInstrumentSamples("Gunshot")).toBe(false);
  });

  it("UTCID03 both drum kits play from samples", () => {
    expect(hasInstrumentSamples("Standard Drum Kit")).toBe(true);
    expect(hasInstrumentSamples("Orchestra Drum Kit")).toBe(true);
  });

  it("UTCID04 agrees with the sampler options for every melodic instrument", () => {
    for (const inst of GM_INSTRUMENTS) {
      if (inst.category === "Drum Kit") continue;
      expect(hasInstrumentSamples(inst.name)).toBe(getInstrumentSamplerOptions(inst.name) !== null);
    }
  });
});
