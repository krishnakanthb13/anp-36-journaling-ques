import { jest } from "@jest/globals";
import { runJournalReport } from "../lib/features/journalReport.js";

const PLAIN_BODY =
  "### Loneliness\n- Q1: Who do you miss most?\n- A1:\n\n- Q2: When is it worst?\n- A2:";

function mockFetchText(text, { status = 200 } = {}) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
    headers: { get: () => null },
    json: async () =>
      status === 200
        ? { candidates: [{ content: { parts: [{ text }] } }] }
        : { error: { message: "overloadedupstream" } },
  });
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

describe("runJournalReport (AI Report) — Happy Path", () => {
  it("prompts, generates plain Markdown via REST, writes topic-titled note with footer, navigates", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp();

    await runJournalReport(app);

    expect(app.prompt.mock.calls[0][1].inputs).toHaveLength(4);
    const [name, tags] = app.createNote.mock.calls[0];
    expect(name).toBe("Loneliness");
    expect(tags).toEqual(["-reports/-journal-ques"]);

    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).toContain(PLAIN_BODY);
    expect(content).toContain("> Topic: Loneliness.");
    expect(content).toContain("> Category: Emotions.");
    expect(content).toContain("> Situation: Missing someone close.");
    expect(content).toContain("> Number of Questions: 5.");
    // The model returned 2 questions for a 5-question request: the mismatch is
    // recorded in the footer rather than hidden.
    expect(content).toContain("> Questions Returned: 2.");
    expect(content).toMatch(/> When: Journaling_Questions_\d{6}_\d{6}/);
    expect(content).toContain("> Model: gemini-3.8-flash.");

    expect(app.navigate).toHaveBeenCalledWith(
      "https://www.amplenote.com/notes/note-uuid",
    );
    const alerts = app.alert.mock.calls.map((c) => c[0]);
    expect(alerts[0]).toContain("Operation has started");
    expect(alerts.at(-1)).toContain(
      "Gemini returned 2 of the 5 requested questions",
    );
    expect(app.context.setStatus.mock.calls.map((c) => c[0])).toEqual([
      "Generating your journaling questions…",
      "Saving your journaling questions…",
      "",
    ]);

    // REST plain-text transport: single call, no structured schema
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
    expect(sent.generationConfig.responseMimeType).toBeUndefined();
    expect(sent.contents[0].parts[0].text).toContain(
      "Questions to Journal on the Topic: Loneliness (Missing someone close)",
    );
    expect(sent.generationConfig.maxOutputTokens).toBe(2048);
  });

  it("uses the sanitized custom topic as the note title", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({
      prompt: jest
        .fn()
        .mockResolvedValue([
          "gemini-3.8-flash",
          "random",
          "  My\njournal  ",
          "2",
        ]),
    });
    await runJournalReport(app);
    expect(app.createNote.mock.calls[0][0]).toBe("My journal");
    expect(app.insertNoteContent.mock.calls[0][1]).toContain(
      "> Number of Questions: 2.",
    );
    // Custom topics have no catalog category/situation to record
    expect(app.insertNoteContent.mock.calls[0][1]).not.toContain("> Category:");
  });

  it("strips dangerous HTML from model output before insert (regression: W2 blocklist)", async () => {
    globalThis.fetch = mockFetchText(
      "### Loneliness\n<script>alert(1)</script>\n- Q1: Who?\n- A1:",
    );
    const app = createMockApp();
    await runJournalReport(app);
    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).not.toContain("<script>");
    expect(content).toContain("- Q1: Who?");
  });
});

describe("runJournalReport (AI Report) — count handling", () => {
  it("uses the plain completion message and omits the returned line when the count matches", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({
      prompt: jest
        .fn()
        .mockResolvedValue(["gemini-3.8-flash", "loneliness", "", "2"]),
    });
    await runJournalReport(app);
    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).toContain("> Number of Questions: 2.");
    expect(content).not.toContain("Questions Returned:");
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Operation has been Completed. You can start Journaling",
    );
  });

  it("omits the returned line and mismatch alert when plain markers are unrecognized (regression: false zero)", async () => {
    const markerless =
      "### Loneliness\n\n**Who do you miss most?**\n\nSome reflective prose.";
    globalThis.fetch = mockFetchText(markerless);
    const app = createMockApp();
    await runJournalReport(app);
    const content = app.insertNoteContent.mock.calls[0][1];
    expect(content).toContain("> Number of Questions: 5.");
    expect(content).not.toContain("Questions Returned:");
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Operation has been Completed. You can start Journaling",
    );
    expect(app.alert.mock.calls.at(-1)[0]).not.toContain("returned 0 of");
  });
});

describe("runJournalReport (AI Report) — Edge Cases", () => {
  it("alerts the cancellation message and does nothing else when cancelled", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
    await runJournalReport(app);
    expect(app.alert).toHaveBeenCalledWith(
      expect.stringContaining("Tata! Bye Bye!"),
      { preface: "Journaling Questions" },
    );
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(app.createNote).not.toHaveBeenCalled();
  });

  it("stops at the missing-API-key alert without prompting", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({ settings: {} });
    await runJournalReport(app);
    expect(app.alert.mock.calls[0][0]).toContain("No Gemini API key found");
    expect(app.prompt).not.toHaveBeenCalled();
  });
});

describe("runJournalReport (AI Report) — Error Handling", () => {
  it("reports a throwing prompt instead of rejecting", async () => {
    const app = createMockApp({
      prompt: jest.fn().mockRejectedValue(new Error("prompt exploded")),
    });
    await expect(runJournalReport(app)).resolves.toBeUndefined();
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Could not read your journaling options.",
    );
  });

  it("alerts generation failure and creates no note on HTTP errors", async () => {
    globalThis.fetch = mockFetchText("", { status: 503 });
    const app = createMockApp();
    await runJournalReport(app);
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Journaling questions generation failed.",
    );
    expect(app.createNote).not.toHaveBeenCalled();
  });

  it("treats an empty model response as a generation failure (regression: empty guard)", async () => {
    globalThis.fetch = mockFetchText("   ");
    const app = createMockApp();
    await runJournalReport(app);
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "Journaling questions generation failed.",
    );
    expect(app.createNote).not.toHaveBeenCalled();
  });

  it("rolls back the empty note when inserting content fails", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({
      insertNoteContent: jest
        .fn()
        .mockRejectedValue(new Error("insert exploded")),
    });
    await runJournalReport(app);
    expect(app.deleteNote).toHaveBeenCalledWith({ uuid: "note-uuid" });
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "The empty note was removed.",
    );
    expect(app.navigate).not.toHaveBeenCalled();
  });

  it("notes a possibly left-behind note when rollback reports failure", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({
      insertNoteContent: jest
        .fn()
        .mockRejectedValue(new Error("insert exploded")),
      deleteNote: jest.fn().mockResolvedValue(false),
    });
    await runJournalReport(app);
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "An empty note may have been left behind.",
    );
  });

  it("reports saved-but-unopened when navigation is rejected", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({ navigate: jest.fn().mockResolvedValue(false) });
    await runJournalReport(app);
    expect(app.insertNoteContent).toHaveBeenCalled();
    expect(app.alert.mock.calls.at(-1)[0]).toContain(
      "AI Report saved, but the note could not be opened.",
    );
  });

  it("resolves instead of rejecting when the host alert is unavailable (regression)", async () => {
    globalThis.fetch = mockFetchText(PLAIN_BODY);
    const app = createMockApp({
      alert: jest.fn().mockRejectedValue(new Error("alert gone")),
    });
    await expect(runJournalReport(app)).resolves.toBeUndefined();
  });
});
