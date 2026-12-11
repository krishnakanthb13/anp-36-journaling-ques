import {
  normalizePromptResult,
  parseNumberOfQuestions,
} from "../lib/utils/coerce.js";

const INPUTS = [
  { label: "One" },
  { label: "Two" },
  { label: "Three" },
  { label: "Four" },
];

describe("normalizePromptResult — Happy Path", () => {
  it("passes arrays through unchanged", () => {
    expect(normalizePromptResult(["a", "b"], INPUTS)).toEqual(["a", "b"]);
  });

  it("maps label-keyed objects positionally", () => {
    expect(normalizePromptResult({ One: "1", Three: "3" }, INPUTS)).toEqual([
      "1",
      undefined,
      "3",
      undefined,
    ]);
  });

  it("falls back to numeric keys for objects without labels", () => {
    expect(normalizePromptResult({ 0: "x", 2: "z" }, INPUTS)).toEqual([
      "x",
      undefined,
      "z",
      undefined,
    ]);
  });

  it("wraps a lone primitive answer", () => {
    expect(normalizePromptResult("only", INPUTS)).toEqual(["only"]);
    expect(normalizePromptResult(true, INPUTS)).toEqual([true]);
  });
});

describe("normalizePromptResult — Edge Cases / Error Handling", () => {
  it("treats null/undefined as cancellation", () => {
    expect(normalizePromptResult(null, INPUTS)).toBeNull();
    expect(normalizePromptResult(undefined, INPUTS)).toBeNull();
  });

  it("treats empty array/object answers as cancellation when inputs exist (regression)", () => {
    expect(normalizePromptResult([], INPUTS)).toBeNull();
    expect(normalizePromptResult({}, INPUTS)).toBeNull();
  });

  it("returns an empty array when no inputs were declared", () => {
    expect(normalizePromptResult([])).toEqual([]);
    expect(normalizePromptResult(["a"])).toEqual(["a"]);
  });
});

describe("parseNumberOfQuestions — Happy Path", () => {
  it("parses numeric strings and numbers, trimming and flooring", () => {
    expect(parseNumberOfQuestions("5")).toBe(5);
    expect(parseNumberOfQuestions(" 3 ")).toBe(3);
    expect(parseNumberOfQuestions(7.9)).toBe(7);
    expect(parseNumberOfQuestions(1)).toBe(1);
  });
});

describe("parseNumberOfQuestions — Edge Cases", () => {
  it("falls back for blank, non-numeric, and non-positive input", () => {
    for (const value of ["abc", "", "0", "-2", 0, NaN, null, undefined]) {
      expect(parseNumberOfQuestions(value)).toBe(5);
    }
    expect(parseNumberOfQuestions("nope", 9)).toBe(9);
  });

  it("clamps to the 20 maximum and floors sub-1 positives to 1", () => {
    expect(parseNumberOfQuestions("99")).toBe(20);
    expect(parseNumberOfQuestions(20)).toBe(20);
    expect(parseNumberOfQuestions(0.5)).toBe(1);
  });

  it("clamps a caller-supplied fallback too (regression)", () => {
    expect(parseNumberOfQuestions("nope", 99)).toBe(20);
    expect(parseNumberOfQuestions("nope", 0)).toBe(5);
    expect(parseNumberOfQuestions("nope", NaN)).toBe(5);
  });
});
