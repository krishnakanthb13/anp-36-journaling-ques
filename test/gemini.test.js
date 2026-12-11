import { jest } from "@jest/globals";
import {
  GeminiError,
  describeError,
  extractText,
  generateContent,
  generateContentWithRetry,
  generateStructuredFields,
  isRetryable,
  parseRetryAfter,
  warrantsModelFallback,
} from "../lib/api/gemini.js";
import {
  GEMINI_SAFETY_SETTINGS,
  GEMINI_TEMPERATURE,
  JOURNAL_QUESTIONS_FIELDS,
  JOURNAL_QUESTIONS_SCHEMA,
} from "../lib/constants.js";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const textBody = (text) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

function mockFetch(
  body,
  { status = 200, url = GEMINI_URL, headers = {} } = {},
) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    url,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
  });
}

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("GeminiError — Happy Path", () => {
  it("is an Error carrying name, message, and status", () => {
    const err = new GeminiError("boom", 503);
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("GeminiError");
    expect(err.message).toBe("boom");
    expect(err.status).toBe(503);
  });
});

describe("parseRetryAfter — Happy Path / Edge Cases", () => {
  it("parses delta-seconds and HTTP dates, caps at 15s, floors invalid to undefined/0", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("999")).toBe(15000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(new Date(Date.now() - 60000).toUTCString())).toBe(0);
    for (const value of ["", "garbage", null, undefined, 42])
      expect(parseRetryAfter(value)).toBeUndefined();
  });
});

describe("isRetryable / warrantsModelFallback — Happy Path", () => {
  it("retries only transient statuses, falls back models on 404/not-found 400", () => {
    for (const status of [0, 429, 500, 502, 503, 504])
      expect(isRetryable(new GeminiError("x", status))).toBe(true);
    for (const status of [400, 401, 403, 404])
      expect(isRetryable(new GeminiError("x", status))).toBe(false);
    expect(isRetryable(new Error("plain"))).toBe(false);
    expect(warrantsModelFallback(new GeminiError("x", 404))).toBe(true);
    expect(
      warrantsModelFallback(new GeminiError("models/m1 is not found", 400)),
    ).toBe(true);
    expect(warrantsModelFallback(new GeminiError("bad request", 400))).toBe(
      false,
    );
  });
});

describe("extractText / describeError — Happy Path", () => {
  it("joins non-thought text parts and tolerates missing candidates", () => {
    const data = {
      candidates: [
        {
          content: {
            parts: [
              { text: "Hel" },
              { text: "IGNORED", thought: true },
              { text: "lo" },
              { text: 5 },
            ],
          },
        },
      ],
    };
    expect(extractText(data)).toBe("Hello");
    expect(extractText(null)).toBe("");
    expect(extractText({ candidates: [] })).toBe("");
  });

  it("maps auth, rate-limit, and block failures to actionable messages", () => {
    expect(describeError(401, {})).toMatch(/rejected the API key/);
    expect(describeError(403, {})).toMatch(/rejected the API key/);
    expect(describeError(429, {})).toMatch(/rate limit/);
    expect(
      describeError(200, { promptFeedback: { blockReason: "SAFETY" } }),
    ).toMatch(/blocked this request \(SAFETY\)/);
    expect(
      describeError(500, { error: { message: "upstream broke" } }),
    ).toMatch(/Gemini error 500: upstream broke/);
    expect(describeError(500, null)).toMatch(/status 500/);
  });
});

describe("generateContent — Happy Path", () => {
  it("posts prompt with safety settings, defaults, and API-key header (never in URL)", async () => {
    const fetchMock = mockFetch(textBody("hello"));
    globalThis.fetch = fetchMock;

    await expect(
      generateContent({
        apiKey: "secret-key",
        model: "gemini-3.8-flash",
        prompt: "hi",
      }),
    ).resolves.toBe("hello");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(GEMINI_URL);
    expect(url).not.toContain("secret-key");
    expect(init.headers["x-goog-api-key"]).toBe("secret-key");
    // Redirects must not be followed: the key header could be re-sent off-host.
    expect(init.redirect).toBe("error");
    const sent = JSON.parse(init.body);
    expect(sent.contents).toEqual([{ role: "user", parts: [{ text: "hi" }] }]);
    expect(sent.safetySettings).toEqual(GEMINI_SAFETY_SETTINGS);
    expect(sent.generationConfig.temperature).toBe(GEMINI_TEMPERATURE);
    expect(sent.generationConfig.responseMimeType).toBeUndefined();
  });

  it("requests structured JSON when a responseSchema is given", async () => {
    globalThis.fetch = mockFetch(textBody("{}"));
    await generateContent({
      apiKey: "k",
      model: "m",
      prompt: "p",
      responseSchema: JOURNAL_QUESTIONS_SCHEMA,
    });
    const sent = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
    expect(sent.generationConfig.responseMimeType).toBe("application/json");
    expect(sent.generationConfig.responseSchema).toEqual(
      JOURNAL_QUESTIONS_SCHEMA,
    );
  });
});

describe("generateContent — Error Handling", () => {
  it("throws a 401 GeminiError without calling fetch when the key is missing", async () => {
    const fetchMock = mockFetch(textBody("x"));
    globalThis.fetch = fetchMock;
    await expect(
      generateContent({ apiKey: "", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps HTTP failures to GeminiError with status (and Retry-After on 429)", async () => {
    globalThis.fetch = mockFetch(
      { error: { message: "slow down" } },
      { status: 429, headers: { "retry-after": "2" } },
    );
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      status: 429,
      retryAfterMs: 2000,
    });

    globalThis.fetch = mockFetch(
      { error: { message: "nope" } },
      { status: 400 },
    );
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("distinguishes truncated, blocked, and genuinely empty 200 responses", async () => {
    globalThis.fetch = mockFetch({
      candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }],
    });
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/token limit/),
    });

    globalThis.fetch = mockFetch({
      candidates: [{ finishReason: "SAFETY", content: { parts: [] } }],
    });
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/blocked this response \(SAFETY\)/),
    });

    globalThis.fetch = mockFetch({ candidates: [{ content: { parts: [] } }] });
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/empty response/),
    });
  });

  it("rejects a partial answer marked MAX_TOKENS even when text is present (regression: silent truncation)", async () => {
    globalThis.fetch = mockFetch({
      candidates: [
        {
          finishReason: "MAX_TOKENS",
          content: { parts: [{ text: "- Q1: partial question" }] },
        },
      ],
    });
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/token limit/),
    });
  });

  it("wraps network failures as status-0 GeminiErrors", async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error("socket hangup"));
    await expect(
      generateContent({ apiKey: "k", model: "m", prompt: "p" }),
    ).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("Could not reach Gemini"),
    });
  });
});

describe("generateContentWithRetry — Happy Path / Error Handling", () => {
  it("retries a transient failure on the same model, then succeeds", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        url: GEMINI_URL,
        headers: { get: () => null },
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        url: GEMINI_URL,
        headers: { get: () => null },
        json: async () => textBody("recovered"),
      });
    globalThis.fetch = fetchMock;
    const onModelUsed = jest.fn();

    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["m1"],
        retryDelayMs: 1,
        prompt: "p",
        onModelUsed,
      }),
    ).resolves.toBe("recovered");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onModelUsed).toHaveBeenCalledWith("m1");
  });

  it("falls through to the next model on 404 without retrying the dead model", async () => {
    const fetchMock = jest.fn(async (url) =>
      url.includes("dead-model")
        ? {
            ok: false,
            status: 404,
            url,
            headers: { get: () => null },
            json: async () => ({ error: { message: "not found" } }),
          }
        : {
            ok: true,
            status: 200,
            url,
            headers: { get: () => null },
            json: async () => textBody("from-backup"),
          },
    );
    globalThis.fetch = fetchMock;

    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["dead-model", "backup-model"],
        retryDelayMs: 1,
        prompt: "p",
      }),
    ).resolves.toBe("from-backup");
    expect(
      fetchMock.mock.calls.filter(([url]) => url.includes("dead-model")),
    ).toHaveLength(1);
  });

  it("retries a genuine HTTP 504 on the same model instead of skipping to fallback", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 504,
        url: GEMINI_URL,
        headers: { get: () => null },
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        url: GEMINI_URL,
        headers: { get: () => null },
        json: async () => textBody("after gateway timeout"),
      });
    globalThis.fetch = fetchMock;

    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["m1"],
        attempts: 2,
        retryDelayMs: 1,
        prompt: "p",
      }),
    ).resolves.toBe("after gateway timeout");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("stops at the overall deadline without walking remaining models", async () => {
    const fetchMock = mockFetch(textBody("unused"));
    globalThis.fetch = fetchMock;
    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["m1", "m2"],
        totalTimeoutMs: 0,
        retryDelayMs: 1,
        prompt: "p",
      }),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/did not respond within/),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aborts immediately on hard failures and reports tried models after exhaustion", async () => {
    globalThis.fetch = mockFetch(
      { error: { message: "bad key" } },
      { status: 401 },
    );
    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["m1", "m2"],
        retryDelayMs: 1,
        prompt: "p",
      }),
    ).rejects.toMatchObject({ status: 401 });
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    globalThis.fetch = mockFetch({}, { status: 503 });
    await expect(
      generateContentWithRetry({
        apiKey: "k",
        models: ["m1"],
        attempts: 1,
        retryDelayMs: 1,
        prompt: "p",
      }),
    ).rejects.toMatchObject({
      message: expect.stringContaining("(Tried: m1.)"),
    });
  });
});

describe("generateStructuredFields — Happy Path / Error Handling", () => {
  const structuredParams = {
    apiKey: "k",
    models: ["m1"],
    retryDelayMs: 1,
    responseSchema: JOURNAL_QUESTIONS_SCHEMA,
    fields: JOURNAL_QUESTIONS_FIELDS,
    requiredField: "questions",
    prompt: "p",
  };

  it("normalizes intro/questions: collapses lines, caps, drops empty questions", async () => {
    globalThis.fetch = mockFetch(
      textBody(
        JSON.stringify({
          intro: "# Injected heading\nPlease write.",
          questions: [
            { question: "Who\n- evil bullet?", hint: "One person." },
            { question: "", hint: "dropped" },
            { question: "When is it worst?", hint: "Evenings?" },
          ],
        }),
      ),
    );
    const fields = await generateStructuredFields(structuredParams);
    expect(fields.intro).toBe("# Injected heading Please write.");
    expect(fields.questions).toEqual([
      { question: "Who - evil bullet?", hint: "One person." },
      { question: "When is it worst?", hint: "Evenings?" },
    ]);
  });

  it("strips accidental markdown fences around the JSON (regression)", async () => {
    globalThis.fetch = mockFetch(
      textBody(
        '```json\n{"intro":"i","questions":[{"question":"q?","hint":"h"}]}\n```',
      ),
    );
    const fields = await generateStructuredFields(structuredParams);
    expect(fields.questions).toEqual([{ question: "q?", hint: "h" }]);
  });

  it("rejects invalid JSON and empty question lists with readable errors", async () => {
    globalThis.fetch = mockFetch(textBody("not json at all"));
    await expect(generateStructuredFields(structuredParams)).rejects.toThrow(
      /not valid JSON/,
    );

    globalThis.fetch = mockFetch(
      textBody(
        JSON.stringify({ intro: "i", questions: [{ question: "", hint: "" }] }),
      ),
    );
    await expect(generateStructuredFields(structuredParams)).rejects.toThrow(
      /no journaling questions/,
    );
  });
});
