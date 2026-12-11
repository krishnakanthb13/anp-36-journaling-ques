import {
  appendJournalFooter,
  countQuestionMarkers,
  renderAiJournalQuestions,
} from "../lib/utils/markdown.js";

const QUESTIONS = [
  { question: "Who do you miss most?", hint: "Name one person." },
  { question: "When is it worst?", hint: "" },
];

describe("renderAiJournalQuestions — Happy Path", () => {
  it("renders heading, intro, then numbered Q/Hint/A groups (blank line between)", () => {
    const body = renderAiJournalQuestions({
      intro: "Writing can help.",
      questions: QUESTIONS,
      topic: "Loneliness",
    });
    expect(body).toBe(
      [
        "### Loneliness",
        "",
        "Writing can help.",
        "",
        "- Q1: Who do you miss most?",
        "  - Hint: Name one person.",
        "- A1:",
        "",
        "- Q2: When is it worst?",
        "- A2:",
      ].join("\n"),
    );
  });

  it("omits empty hints and empty questions, renumbering the rest", () => {
    const body = renderAiJournalQuestions({
      intro: "",
      topic: "Grief",
      questions: [
        { question: "  ", hint: "dropped" },
        { question: "Kept?", hint: "" },
      ],
    });
    expect(body).toBe("### Grief\n\n- Q1: Kept?\n- A1:");
  });
});

describe("renderAiJournalQuestions — Edge Cases", () => {
  it("falls back to the default topic heading for blank topics", () => {
    expect(
      renderAiJournalQuestions({ intro: "", questions: [], topic: "  " }),
    ).toBe("### Random Topic");
    expect(renderAiJournalQuestions({})).toBe("### Random Topic");
  });

  it("escapes model text so it cannot inject note structure", () => {
    const body = renderAiJournalQuestions({
      intro: "# Injected\nheading",
      topic: "Topic *x*",
      questions: [{ question: "# Hack\n- evil bullet", hint: "**bold**" }],
    });
    expect(body).toContain("### Topic \\*x\\*");
    expect(body).toContain("- Q1: \\# Hack - evil bullet");
    expect(body).not.toContain("\n# Injected");
    expect(
      body.split("\n").filter((line) => line.startsWith("#")),
    ).toHaveLength(1);
  });
});

describe("countQuestionMarkers — Happy Path / Edge Cases", () => {
  it("counts recognized Q markers across bullet styles and punctuation", () => {
    expect(countQuestionMarkers("- Q1: Who?\n- Q2: When?")).toBe(2);
    expect(countQuestionMarkers("* Q1. Who?\n+ Q2) When?")).toBe(2);
    expect(countQuestionMarkers("  - Q3 — spaced")).toBe(0); // em dash is not a separator
    expect(countQuestionMarkers("no questions here")).toBe(0);
    expect(countQuestionMarkers(null)).toBe(0);
    expect(countQuestionMarkers(42)).toBe(0);
  });
});

describe("appendJournalFooter — Happy Path", () => {
  it("records the full selection (category + situation) and appends Model only when given", () => {
    const withModel = appendJournalFooter("### Body", {
      topic: "Loneliness",
      category: "Emotions",
      situation: "Missing someone close",
      numberOfQuestions: 5,
      stamp: "Journaling_Questions_261211_143005",
      model: "gemini-3.1-flash-lite",
    });
    expect(withModel).toBe(
      [
        "### Body",
        "",
        "> Topic: Loneliness.",
        "> Category: Emotions.",
        "> Situation: Missing someone close.",
        "> Number of Questions: 5.",
        "> When: Journaling_Questions_261211_143005",
        "> Model: gemini-3.1-flash-lite.",
      ].join("\n"),
    );

    const withoutModel = appendJournalFooter("### Body", {
      topic: "Loneliness",
      numberOfQuestions: 5,
      stamp: "Journaling_Questions_261211_143005",
    });
    expect(withoutModel).not.toContain("Model:");
    expect(withoutModel).not.toContain("Category:");
    expect(withoutModel).not.toContain("Situation:");
  });
});

describe("appendJournalFooter — Edge Cases / Regression", () => {
  it("emits the stamp verbatim with unescaped underscores (regression)", () => {
    const out = appendJournalFooter("body", {
      topic: "X",
      numberOfQuestions: 1,
      stamp: "Journaling_Questions_261211_143005",
    });
    expect(out).toContain("> When: Journaling_Questions_261211_143005");
    expect(out).not.toContain("\\_");
  });

  it("escapes the topic, trims the body, and defaults the topic", () => {
    const out = appendJournalFooter("\n\nbody\n\n", {
      topic: "Love & Loss",
      numberOfQuestions: 3,
      stamp: "S",
    });
    expect(out.startsWith("body\n")).toBe(true);
    expect(out).toContain("> Topic: Love &amp; Loss.");
    expect(
      appendJournalFooter("b", { numberOfQuestions: 1, stamp: "S" }),
    ).toContain("> Topic: Random Topic.");
  });

  it("records a Questions Returned line only when the count differs (regression: visible mismatch)", () => {
    const mismatched = appendJournalFooter("body", {
      topic: "X",
      numberOfQuestions: 5,
      returnedQuestions: 3,
      stamp: "S",
    });
    expect(mismatched).toContain("> Number of Questions: 5.");
    expect(mismatched).toContain("> Questions Returned: 3.");

    const matched = appendJournalFooter("body", {
      topic: "X",
      numberOfQuestions: 3,
      returnedQuestions: 3,
      stamp: "S",
    });
    expect(matched).not.toContain("Questions Returned:");

    const unknown = appendJournalFooter("body", {
      topic: "X",
      numberOfQuestions: 3,
      stamp: "S",
    });
    expect(unknown).not.toContain("Questions Returned:");

    // 0 means "unknown" (plain flow found no `- Qn:` markers), not a real
    // zero-return: it must omit the line instead of printing a false `0`.
    const zeroUnknown = appendJournalFooter("body", {
      topic: "X",
      numberOfQuestions: 5,
      returnedQuestions: 0,
      stamp: "S",
    });
    expect(zeroUnknown).not.toContain("Questions Returned:");
  });

  it("defaults a missing/non-finite requested count instead of rendering undefined", () => {
    expect(appendJournalFooter("body", { topic: "X", stamp: "S" })).toContain(
      "> Number of Questions: 5.",
    );
    expect(
      appendJournalFooter("body", {
        topic: "X",
        numberOfQuestions: NaN,
        stamp: "S",
      }),
    ).toContain("> Number of Questions: 5.");
  });
});
