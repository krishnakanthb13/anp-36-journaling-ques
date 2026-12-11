import { jest } from "@jest/globals";
import { runAiJournalQuestions } from "../lib/features/aiJournalQuestions.js";

const STRUCTURED = {
  intro: "Writing about loneliness can surface what you miss.",
  questions: [
    { question: "Who do you miss most?", hint: "Name one person." },
    { question: "When is it worst?", hint: "Evenings or mornings?" },
    { question: "What would help today?", hint: "One small step." },
  ],
};

function structuredResponse(payload, url) {
  return {
    ok: true,
    status: 200,
    url,
    headers: { get: () => null },
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
    }),
  };
}

function mockFetchStructured(payload = STRUCTURED) {
  return jest.fn(async (url) => structuredResponse(payload, url));
}

function createMockApp(overrides = {}) {
  return {
    settings: { "Gemini API Key": "test-key" },
    alert: jest.fn().mockResolvedValue(null),
    prompt: jest
      .fn()
      .mockResolvedValue(["gemini-3.8-flash", "loneliness", "", "5"]),
    createNote: jest.fn().mockResolvedValue("note-uuid"),
    insertNoteContent: jest.fn().mockResolvedValue(undefined),
    deleteNote: jest.fn().mockResolvedValue(true),
    navigate: jest.fn().mockResolvedValue(true),
    context: { setStatus: jest.fn() },
    ...overrides,
  };
}

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe("runAiJournalQuestions (AI Report with Hints) — Happy Path", () => {
  it("sends tagged JSON, renders intro + Q/Hint/A groups, writes footer with model, navigates", async () => {
    const fetchMock = mockFetchStructured();
    globalThis.fetch = fetchMock;
    const app = createMockApp();

    await runAiJournalQuestions(app);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.generationConfig.responseMimeType).toBe("application/json");
    expect(sent.generationConfig.responseSchema.properties).toHaveProperty(
      "questions",
    );
    const promptText = sent.contents[0].parts[0].text;
    expect(promptText).toContain("<journal_request>");
    expect(
      JSON.parse(promptText.split("\n").find((l) => l.startsWith("{"))),
    ).toEqual({
      topic: "Loneliness",
      situation: expect.stringContaining("Missing someone"),
      numberOfQuestions: 5,
    });

    const [name, tags] = app.createNote.mock.calls[0];
    expect(name).toBe("Loneliness");
    expect(tags).toEqual(["-reports/-journal-ques"]);

    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).toContain("### Loneliness");
    expect(content).toContain(
      "Writing about loneliness can surface what you miss.",
    );
    expect(content).toContain(
      "- Q1: Who do you miss most?\n  - Hint: Name one person.\n- A1:",
    );
    expect(content).toContain("- Q3: What would help today?");
    expect(content).toContain("> Topic: Loneliness.");
    expect(content).toContain("> Category: Emotions.");
    expect(content).toContain("> Situation: Missing someone close.");
    expect(content).toContain("> Model: gemini-3.8-flash.");
    // 3 questions returned for a 5-question request: recorded, not hidden.
    expect(content).toContain("> Questions Returned: 3.");

    expect(app.navigate).toHaveBeenCalledWith(
      "https://www.amplenote.com/notes/note-uuid",
    );
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Gemini returned 3 of the 5 requested questions",
    );
    expect(app.context.setStatus.mock.calls.map((c) => c[0])).toEqual([
      "Generating your journaling questions…",
      "Saving your journaling questions…",
      "",
    ]);
  });

  it("slices returned questions to the requested count", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({
      prompt: jest
        .fn()
        .mockResolvedValue(["gemini-3.8-flash", "loneliness", "", "2"]),
    });
    await runAiJournalQuestions(app);
    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).toContain("- Q2: When is it worst?");
    expect(content).not.toContain("Q3:");
    expect(content).toContain("> Number of Questions: 2.");
    // Sliced to the requested 2, so no mismatch line.
    expect(content).not.toContain("Questions Returned:");
  });

  it("clamps an absurd requested count before it reaches the prompt (regression)", async () => {
    const fetchMock = mockFetchStructured();
    globalThis.fetch = fetchMock;
    const app = createMockApp({
      prompt: jest
        .fn()
        .mockResolvedValue(["gemini-3.8-flash", "loneliness", "", "99"]),
    });
    await runAiJournalQuestions(app);
    const promptText = JSON.parse(fetchMock.mock.calls[0][1].body).contents[0]
      .parts[0].text;
    expect(
      JSON.parse(promptText.split("\n").find((l) => l.startsWith("{")))
        .numberOfQuestions,
    ).toBe(20);
  });

  it("falls back to the Flash Lite chain and labels the fallback in the footer (regression)", async () => {
    const fetchMock = jest.fn(async (url) =>
      url.includes("gemini-3.8-flash")
        ? {
            ok: false,
            status: 404,
            url,
            headers: { get: () => null },
            json: async () => ({ error: { message: "not found" } }),
          }
        : structuredResponse(STRUCTURED, url),
    );
    globalThis.fetch = fetchMock;
    const app = createMockApp();

    await runAiJournalQuestions(app);

    expect(fetchMock.mock.calls[0][0]).toContain("gemini-3.8-flash");
    expect(fetchMock.mock.calls[1][0]).toContain("gemini-3.1-flash-lite");
    // Footer escapes the label inline (parentheses included), as in anp-30.
    expect(app.insertNoteContent.mock.calls[0][1]).toContain(
      "> Model: gemini-3.1-flash-lite \\(fallback from gemini-3.8-flash\\).",
    );
  });
});

describe("runAiJournalQuestions (AI Report with Hints) — Edge Cases", () => {
  it("alerts cancellation and sends nothing when cancelled", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
    await runAiJournalQuestions(app);
    expect(app.alert).toHaveBeenCalledWith(
      expect.stringContaining("Tata! Bye Bye!"),
      { preface: "Journaling Questions" },
    );
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(app.createNote).not.toHaveBeenCalled();
  });

  it("stops at the missing-API-key alert without prompting", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({ settings: {} });
    await runAiJournalQuestions(app);
    expect(app.alert.mock.calls[0][0]).toContain("No Gemini API key found");
    expect(app.prompt).not.toHaveBeenCalled();
  });
});

describe("runAiJournalQuestions (AI Report with Hints) — Error Handling", () => {
  it("reports a throwing prompt instead of rejecting", async () => {
    const app = createMockApp({
      prompt: jest.fn().mockRejectedValue(new Error("prompt exploded")),
    });
    await expect(runAiJournalQuestions(app)).resolves.toBeUndefined();
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Could not read your journaling options.",
    );
  });

  it("alerts generation failure on invalid JSON and creates no note", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      headers: { get: () => null },
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "not json" }] } }],
      }),
    });
    const app = createMockApp();
    await runAiJournalQuestions(app);
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Journaling questions generation failed.",
    );
    expect(app.alert.mock.calls.at(-1)[0]).toContain("not valid JSON");
    expect(app.createNote).not.toHaveBeenCalled();
    expect(app.context.setStatus.mock.calls.at(-1)[0]).toBe("");
  });

  it("alerts generation failure when the model returns no usable questions", async () => {
    globalThis.fetch = mockFetchStructured({
      intro: "i",
      questions: [{ question: "", hint: "" }],
    });
    const app = createMockApp();
    await runAiJournalQuestions(app);
    expect(app.alert.mock.calls.at(-1)[0]).toContain("no journaling questions");
    expect(app.createNote).not.toHaveBeenCalled();
  });

  it("rolls back the empty note when inserting content fails", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({
      insertNoteContent: jest
        .fn()
        .mockRejectedValue(new Error("insert exploded")),
    });
    await runAiJournalQuestions(app);
    expect(app.deleteNote).toHaveBeenCalledWith({ uuid: "note-uuid" });
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "The empty note was removed.",
    );
  });

  it("reports saved-but-unopened when navigation is rejected", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({ navigate: jest.fn().mockResolvedValue(false) });
    await runAiJournalQuestions(app);
    expect(app.insertNoteContent).toHaveBeenCalled();
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "AI Report with Hints saved, but the note could not be opened.",
    );
  });

  it("resolves instead of rejecting when the host alert is unavailable (regression)", async () => {
    globalThis.fetch = mockFetchStructured();
    const app = createMockApp({
      alert: jest.fn().mockRejectedValue(new Error("alert gone")),
    });
    await expect(runAiJournalQuestions(app)).resolves.toBeUndefined();
  });
});
