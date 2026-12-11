import { buildJournalStamp, formatStamp } from "../lib/utils/datetime.js";

const FIXED = new Date(2026, 11, 11, 14, 30, 5); // local time, zero-padded seconds

describe("formatStamp — Happy Path", () => {
  it("formats YYMMDD_HHMMSS with zero padding", () => {
    expect(formatStamp(FIXED)).toBe("261211_143005");
  });

  it("defaults to the current time in the same shape", () => {
    expect(formatStamp()).toMatch(/^\d{6}_\d{6}$/);
  });
});

describe("buildJournalStamp — Happy Path / Edge Cases", () => {
  it("prefixes the stamp exactly as the original plugin footer did", () => {
    expect(buildJournalStamp(FIXED)).toBe("Journaling_Questions_261211_143005");
  });

  it("matches the stamp shape by default", () => {
    expect(buildJournalStamp()).toMatch(/^Journaling_Questions_\d{6}_\d{6}$/);
  });
});
