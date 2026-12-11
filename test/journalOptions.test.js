import { jest } from "@jest/globals";
import { collectJournalOptions } from "../lib/features/journalOptions.js";
import { DEFAULT_GEMINI_MODEL, JOURNAL_PROMPT } from "../lib/constants.js";

function createMockApp(overrides = {}) {
  return {
    prompt: jest
      .fn()
      .mockResolvedValue(["gemini-3.8-flash", "loneliness", "", "7"]),
    ...overrides,
  };
}

describe("collectJournalOptions — Happy Path", () => {
  it("collects model, resolved topic, and count from positional answers", async () => {
    const app = createMockApp();
    const options = await collectJournalOptions(app);

    expect(options.model).toBe("gemini-3.8-flash");
    expect(options.topic).toMatchObject({
      id: "loneliness",
      topic: "Loneliness",
    });
    expect(options.topic.situation).toContain("Missing someone");
    expect(options.numberOfQuestions).toBe(7);
  });

  it("shows model select, topic dropdown (31 options), custom field, and count in order", async () => {
    const app = createMockApp();
    await collectJournalOptions(app);
    const [message, { inputs }] = app.prompt.mock.calls[0];
    expect(message).toBe(JOURNAL_PROMPT);
    expect(inputs.map((i) => i.label)).toEqual([
      "Gemini Model variants",
      "Topic to Journal About",
      "Custom Topic (optional - overrides the dropdown)",
      "Number of Question?",
    ]);
    expect(inputs[0].options).toHaveLength(5);
    expect(inputs[0].value).toBe(DEFAULT_GEMINI_MODEL);
    expect(inputs[1].options).toHaveLength(31);
    expect(inputs[3]).toMatchObject({ type: "string", value: 5 });
  });

  it("accepts label-keyed object answers from the host", async () => {
    const app = createMockApp({
      prompt: jest.fn().mockResolvedValue({
        "Gemini Model variants": "gemini-3.8-flash",
        "Topic to Journal About": "grief-loss",
        "Custom Topic (optional - overrides the dropdown)": "",
        "Number of Question?": "3",
      }),
    });
    const options = await collectJournalOptions(app);
    expect(options.topic.topic).toBe("Grief & Loss");
    expect(options.numberOfQuestions).toBe(3);
  });
});

describe("collectJournalOptions — Edge Cases", () => {
  it("returns null on cancellation (null or empty answers)", async () => {
    await expect(
      collectJournalOptions(
        createMockApp({ prompt: jest.fn().mockResolvedValue(null) }),
      ),
    ).resolves.toBeNull();
    await expect(
      collectJournalOptions(
        createMockApp({ prompt: jest.fn().mockResolvedValue([]) }),
      ),
    ).resolves.toBeNull();
  });

  it("lets a custom topic override the dropdown and defaults invalid counts/models", async () => {
    const app = createMockApp({
      prompt: jest
        .fn()
        .mockResolvedValue([
          "gemini-2.5-flash-lite",
          "random",
          "My garden",
          "abc",
        ]),
    });
    const options = await collectJournalOptions(app);
    expect(options.model).toBe(DEFAULT_GEMINI_MODEL); // retired model normalized
    expect(options.topic).toEqual({
      id: "custom",
      topic: "My garden",
      category: "",
      situation: "",
    });
    expect(options.numberOfQuestions).toBe(5);
  });
});

describe("collectJournalOptions — Error Handling", () => {
  it("propagates prompt failures to the caller", async () => {
    const app = createMockApp({
      prompt: jest.fn().mockRejectedValue(new Error("prompt exploded")),
    });
    await expect(collectJournalOptions(app)).rejects.toThrow("prompt exploded");
  });

  it("rejects an incomplete answer set instead of silently randomizing a topic (regression)", async () => {
    const app = createMockApp({
      prompt: jest.fn().mockResolvedValue(["gemini-3.8-flash"]),
    });
    await expect(collectJournalOptions(app)).rejects.toThrow(
      /did not return a complete set of options/,
    );
  });
});
