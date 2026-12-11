import { jest } from "@jest/globals";
import {
  alert,
  alertFailure,
  createNote,
  deleteNote,
  getApiKey,
  insertNoteContent,
  openNote,
  prompt,
  requireApiKey,
  setStatus,
  splitContentChunks,
} from "../lib/api/amplenote.js";
import { NOTE_CONTENT_CHUNK_SIZE } from "../lib/constants.js";

function createMockApp(overrides = {}) {
  return {
    settings: { "Gemini API Key": "  test-key  " },
    alert: jest.fn().mockResolvedValue(null),
    prompt: jest.fn().mockResolvedValue(["answer"]),
    createNote: jest.fn().mockResolvedValue("note-uuid"),
    insertNoteContent: jest.fn().mockResolvedValue(undefined),
    deleteNote: jest.fn().mockResolvedValue(true),
    navigate: jest.fn().mockResolvedValue(true),
    context: { setStatus: jest.fn() },
    ...overrides,
  };
}

describe("getApiKey — Happy Path / Edge Cases", () => {
  it("returns the trimmed string key from settings", () => {
    expect(getApiKey(createMockApp())).toBe("test-key");
  });

  it("returns empty string for non-string or missing settings (regression: hand-edited metadata)", () => {
    expect(getApiKey({ settings: { "Gemini API Key": 42 } })).toBe("");
    expect(getApiKey({ settings: { "Gemini API Key": null } })).toBe("");
    expect(getApiKey({})).toBe("");
    expect(getApiKey(null)).toBe("");
  });

  it("strips one matching surrounding quote pair (regression: pasted key)", () => {
    expect(getApiKey({ settings: { "Gemini API Key": '"AIza-key"' } })).toBe(
      "AIza-key",
    );
    expect(getApiKey({ settings: { "Gemini API Key": "'AIza-key'" } })).toBe(
      "AIza-key",
    );
    // Mismatched quotes are left as-is.
    expect(getApiKey({ settings: { "Gemini API Key": "\"AIza-key'" } })).toBe(
      "\"AIza-key'",
    );
  });
});

describe("requireApiKey — Happy Path / Error Handling", () => {
  it("returns the key without alerting when configured", async () => {
    const app = createMockApp();
    await expect(requireApiKey(app)).resolves.toBe("test-key");
    expect(app.alert).not.toHaveBeenCalled();
  });

  it("alerts with the plugin preface and returns null when missing", async () => {
    const app = createMockApp({ settings: {} });
    await expect(requireApiKey(app)).resolves.toBeNull();
    expect(app.alert).toHaveBeenCalledWith(
      expect.stringContaining("No Gemini API key found"),
      {
        preface: "Journaling Questions",
      },
    );
  });
});

describe("alert / prompt / createNote wrappers — Happy Path / Error Handling", () => {
  it("binds and passes through host results", async () => {
    const app = createMockApp();
    await expect(alert(app, "hi", { preface: "P" })).resolves.toBeNull();
    expect(app.alert).toHaveBeenCalledWith("hi", { preface: "P" });
    await expect(prompt(app, "q?", { inputs: [] })).resolves.toEqual([
      "answer",
    ]);
    await expect(createNote(app, "Title", ["tag"])).resolves.toBe("note-uuid");
    expect(app.createNote).toHaveBeenCalledWith("Title", ["tag"]);
  });

  it("throws a clear error when a host method is unavailable", async () => {
    await expect(alert({}, "hi")).rejects.toThrow(
      /"app\.alert" is unavailable/,
    );
    await expect(prompt(null, "q?", {})).rejects.toThrow(/unavailable/);
  });
});

describe("alertFailure — Happy Path / Error Handling", () => {
  it("sanitizes upstream error text onto one capped line under the summary", async () => {
    const app = createMockApp();
    await alertFailure(
      app,
      "Generation failed.",
      new Error("line one\nline\ttwo " + "x".repeat(400)),
    );
    const [message, options] = app.alert.mock.calls[0];
    expect(message.startsWith("Generation failed.\n\nline one line two")).toBe(
      true,
    );
    expect(message.split("\n\n")[1]).not.toContain("\n"); // detail itself is single-line
    expect(options.preface).toBe("Journaling Questions");
  });

  it("shows just the summary when the error has no message", async () => {
    const app = createMockApp();
    await alertFailure(app, "Summary only.", null);
    expect(app.alert.mock.calls[0][0]).toBe("Summary only.");
  });
});

describe("setStatus — Happy Path / Edge Cases", () => {
  it("calls context.setStatus when available and tolerates its absence/failure", () => {
    const app = createMockApp();
    setStatus(app, "Working…");
    expect(app.context.setStatus).toHaveBeenCalledWith("Working…");
    expect(() => setStatus({}, "x")).not.toThrow();
    expect(() =>
      setStatus(
        {
          context: {
            setStatus: () => {
              throw new Error("host gone");
            },
          },
        },
        "x",
      ),
    ).not.toThrow();
  });
});

describe("splitContentChunks — Happy Path / Regression", () => {
  it("splits into bounded chunks whose concatenation is the input (regression: append loop)", () => {
    expect(splitContentChunks("abcdef", 2)).toEqual(["ab", "cd", "ef"]);
    expect(splitContentChunks("short", 90)).toEqual(["short"]);
    expect(splitContentChunks(null)).toEqual([null]);
  });

  it("never splits a surrogate pair across chunks", () => {
    const chunks = splitContentChunks("a😀b", 2);
    expect(chunks.join("")).toBe("a😀b");
    for (const chunk of chunks) expect([...chunk].join("")).toBe(chunk);
  });
});

describe("insertNoteContent / deleteNote — Happy Path / Error Handling", () => {
  it("inserts at the end of the note", async () => {
    const app = createMockApp();
    await insertNoteContent(app, "uuid-1", "body");
    expect(app.insertNoteContent).toHaveBeenCalledWith(
      { uuid: "uuid-1" },
      "body",
      { atEnd: true },
    );
  });

  it("rejects blank UUIDs before touching the host", async () => {
    const app = createMockApp();
    await expect(insertNoteContent(app, "  ", "body")).rejects.toThrow(
      /missing target note UUID/,
    );
    await expect(deleteNote(app, "")).rejects.toThrow(
      /missing target note UUID/,
    );
    expect(app.insertNoteContent).not.toHaveBeenCalled();
    expect(app.deleteNote).not.toHaveBeenCalled();
  });

  it("rejects non-string content instead of forwarding it to the host", async () => {
    const app = createMockApp();
    await expect(insertNoteContent(app, "uuid-1", null)).rejects.toThrow(
      /content must be a string/,
    );
    expect(app.insertNoteContent).not.toHaveBeenCalled();
  });

  it("chunks content larger than the insert limit", async () => {
    const app = createMockApp();
    const big = "x".repeat(NOTE_CONTENT_CHUNK_SIZE + 5);
    await insertNoteContent(app, "uuid-1", big);
    expect(app.insertNoteContent).toHaveBeenCalledTimes(2);
    expect(app.insertNoteContent.mock.calls.map((c) => c[1]).join("")).toBe(
      big,
    );
  });

  it("deletes by handle", async () => {
    const app = createMockApp();
    await expect(deleteNote(app, "uuid-2")).resolves.toBe(true);
    expect(app.deleteNote).toHaveBeenCalledWith({ uuid: "uuid-2" });
  });
});

describe("openNote — Happy Path / Error Handling", () => {
  it("navigates to the encoded note URL", async () => {
    const app = createMockApp();
    await openNote(app, "a/b c");
    expect(app.navigate).toHaveBeenCalledWith(
      "https://www.amplenote.com/notes/a%2Fb%20c",
    );
  });

  it("converts a host-rejected navigation (false) into a throw (regression)", async () => {
    const app = createMockApp({ navigate: jest.fn().mockResolvedValue(false) });
    await expect(openNote(app, "uuid-1")).rejects.toThrow(
      /rejected by the host/,
    );
    await expect(openNote(createMockApp(), " ")).rejects.toThrow(
      /missing target note UUID/,
    );
  });
});
