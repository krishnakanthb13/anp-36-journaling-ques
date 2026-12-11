import { jest } from "@jest/globals";
import { generatePlainText } from "../lib/api/geminiPlain.js";
import { GEMINI_SAFETY_SETTINGS } from "../lib/constants.js";

const URL_OK =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const okResponse = (text) => ({
  ok: true,
  status: 200,
  url: URL_OK,
  headers: { get: () => null },
  json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
});

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("generatePlainText — Happy Path", () => {
  it("returns the model Markdown via one REST attempt with 4 safety categories and no schema (regression: SDK import removed)", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(okResponse("### Loneliness\n- Q1: Who?\n- A1:"));
    globalThis.fetch = fetchMock;

    await expect(
      generatePlainText({
        apiKey: "k",
        model: "gemini-3.8-flash",
        prompt: "p",
        maxOutputTokens: 999,
      }),
    ).resolves.toBe("### Loneliness\n- Q1: Who?\n- A1:");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL_OK);
    const sent = JSON.parse(init.body);
    expect(sent.safetySettings).toEqual(GEMINI_SAFETY_SETTINGS);
    expect(sent.safetySettings).toHaveLength(4);
    expect(sent.generationConfig.responseSchema).toBeUndefined();
    expect(sent.generationConfig.responseMimeType).toBeUndefined();
    expect(sent.generationConfig.maxOutputTokens).toBe(999);
  });
});

describe("generatePlainText — Error Handling", () => {
  it("rejects empty/whitespace responses instead of returning a blank body (regression)", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(okResponse("   \n  "));
    await expect(
      generatePlainText({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toThrow(/empty response/);
  });

  it("rejects without calling fetch when the API key is missing", async () => {
    const fetchMock = jest.fn().mockResolvedValue(okResponse("x"));
    globalThis.fetch = fetchMock;
    await expect(
      generatePlainText({ apiKey: "", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("propagates HTTP failures as GeminiErrors (single attempt, no fallback)", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      url: URL_OK,
      headers: { get: () => null },
      json: async () => ({ error: { message: "overloaded" } }),
    });
    globalThis.fetch = fetchMock;
    await expect(
      generatePlainText({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
