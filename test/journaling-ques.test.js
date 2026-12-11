import plugin from "../journaling-ques.js";
import { runAiJournalQuestions } from "../lib/features/aiJournalQuestions.js";
import { runJournalReport } from "../lib/features/journalReport.js";

describe("plugin entry — Happy Path", () => {
  it("registers exactly the two AI appOptions, both AI-named (regression: naming)", () => {
    expect(Object.keys(plugin.appOption)).toEqual([
      "AI Report",
      "AI Report with Hints",
    ]);
  });

  it("wires AI Report to the plain-text flow and AI Report with Hints to the structured flow", () => {
    expect(plugin.appOption["AI Report"]).toBe(runJournalReport);
    expect(plugin.appOption["AI Report with Hints"]).toBe(
      runAiJournalQuestions,
    );
    expect(typeof plugin.appOption["AI Report"]).toBe("function");
    expect(typeof plugin.appOption["AI Report with Hints"]).toBe("function");
  });
});
