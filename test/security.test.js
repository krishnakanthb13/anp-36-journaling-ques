import {
  assertHttpsUrl,
  assertSecureResponseUrl,
  escapeMarkdownInline,
  sanitizeInline,
  stripDangerousHtml,
  trimText,
} from "../lib/utils/security.js";

describe("sanitizeInline — Happy Path", () => {
  it("collapses whitespace and newlines onto a single line", () => {
    expect(sanitizeInline("  hello \n\t world  ")).toBe("hello world");
  });

  it("strips control, bidi, and invisible characters", () => {
    // NUL and LRM become spaces; the zero-width space is stripped outright.
    expect(sanitizeInline("a\u0000b\u200Ec\u200Bd")).toBe("a b cd");
    expect(sanitizeInline("x\u200Ey")).toBe("x y");
  });
});

describe("sanitizeInline — Edge Cases", () => {
  it("returns empty string for non-strings and non-positive caps", () => {
    for (const value of [null, undefined, 42, {}, []])
      expect(sanitizeInline(value)).toBe("");
    expect(sanitizeInline("abc", 0)).toBe("");
  });

  it("truncates by code point without splitting surrogate pairs (regression)", () => {
    const result = sanitizeInline("😀😀😀😀😀", 5);
    expect(result).toBe("😀😀…");
    expect([...result].length).toBeLessThanOrEqual(5);
    const ascii = sanitizeInline("x".repeat(50), 10);
    expect(ascii).toHaveLength(10);
    expect(ascii.endsWith("…")).toBe(true);
  });
});

describe("trimText — Happy Path / Edge Cases", () => {
  it("trims strings and returns empty for non-strings", () => {
    expect(trimText("  hi  ")).toBe("hi");
    for (const value of [null, undefined, 5, {}])
      expect(trimText(value)).toBe("");
  });
});

describe("escapeMarkdownInline — Happy Path", () => {
  it("escapes markdown specials and HTML metacharacters", () => {
    expect(escapeMarkdownInline("*bold* [link](x)")).toBe(
      "\\*bold\\* \\[link\\]\\(x\\)",
    );
    expect(escapeMarkdownInline("a < b & c > d")).toBe(
      "a &lt; b &amp; c &gt; d",
    );
    expect(escapeMarkdownInline("# Heading `code`")).toBe(
      "\\# Heading \\`code\\`",
    );
  });

  it("collapses newlines and escapes block starters at line start", () => {
    expect(escapeMarkdownInline("one\ntwo")).toBe("one two");
    expect(escapeMarkdownInline("- item")).toBe("\\- item");
    expect(escapeMarkdownInline("1. item")).toBe("1\\. item");
    expect(escapeMarkdownInline(42)).toBe("");
  });
});

describe("stripDangerousHtml — Happy Path", () => {
  it("removes paired dangerous elements with their contents", () => {
    expect(stripDangerousHtml("ok <script>alert(1)</script> tail")).toBe(
      "ok  tail",
    );
    expect(stripDangerousHtml('a<iframe src="x">inner</iframe>b')).toBe("ab");
    expect(stripDangerousHtml("<style>body{}</style>text")).toBe("text");
  });

  it("removes nested dangerous elements (regression: nested svg/script)", () => {
    expect(
      stripDangerousHtml("<svg><svg><script>x</script></svg></svg>after"),
    ).toBe("after");
  });

  it("strips event-handler attributes but keeps benign tags", () => {
    expect(stripDangerousHtml('<img src="pic.png" onerror="alert(1)">')).toBe(
      '<img src="pic.png">',
    );
    expect(stripDangerousHtml('<div onclick="go()">hi</div>')).toBe(
      "<div>hi</div>",
    );
  });

  it("neutralizes javascript:/vbscript: URLs in attributes and Markdown links", () => {
    expect(stripDangerousHtml('<a href="javascript:alert(1)">x</a>')).toBe(
      '<a href="#">x</a>',
    );
    expect(stripDangerousHtml("[click](javascript:alert(1))")).toBe(
      "[click](#)",
    );
  });
});

describe("stripDangerousHtml — Edge Cases", () => {
  it("preserves ordinary Markdown and prose angle brackets", () => {
    const benign = "### Hi\n- Q1: a < b, dear <name>?";
    expect(stripDangerousHtml(benign)).toBe(benign);
  });

  it("removes standalone dangerous tags and returns empty for non-strings", () => {
    expect(stripDangerousHtml('a<script src="evil.js">b')).toBe("ab");
    expect(stripDangerousHtml(42)).toBe("");
    expect(stripDangerousHtml(null)).toBe("");
  });

  it("strips a slash-separated event handler (regression: <img/onerror>)", () => {
    expect(stripDangerousHtml("<img/onerror=alert(1)>")).toBe("<img>");
  });

  it("collapses tab-obfuscated schemes before matching (regression: java\\tscript)", () => {
    expect(stripDangerousHtml("<a href='java\tscript:alert(1)'>x</a>")).toBe(
      '<a href="#">x</a>',
    );
  });

  it("neutralizes reference-style Markdown link definitions (regression)", () => {
    expect(stripDangerousHtml("[x][ref]\n\n[ref]: javascript:alert(1)")).toBe(
      "[x][ref]\n\n[ref]: #",
    );
  });

  it("strips control/bidi/invisible characters while preserving line feeds", () => {
    expect(stripDangerousHtml("a\u200Bb\u0000c\u202Ed")).toBe("abcd");
    expect(stripDangerousHtml("line1\nline2")).toBe("line1\nline2");
  });
});

describe("assertHttpsUrl — Happy Path / Error Handling", () => {
  it("accepts https URLs and rejects http or malformed ones", () => {
    expect(() => assertHttpsUrl("https://example.com/x")).not.toThrow();
    expect(() => assertHttpsUrl("http://example.com/x")).toThrow(/insecure/);
    expect(() => assertHttpsUrl("not a url")).toThrow(/malformed/);
  });
});

describe("assertSecureResponseUrl — Happy Path / Error Handling", () => {
  it("allows missing URLs (test doubles) and same-host https", () => {
    expect(() => assertSecureResponseUrl({})).not.toThrow();
    expect(() =>
      assertSecureResponseUrl(
        { url: "https://generativelanguage.googleapis.com/v1beta/models/x" },
        "generativelanguage.googleapis.com",
      ),
    ).not.toThrow();
  });

  it("rejects https downgrades and unexpected hosts", () => {
    expect(() =>
      assertSecureResponseUrl({
        url: "http://generativelanguage.googleapis.com/x",
      }),
    ).toThrow(/insecure/);
    expect(() =>
      assertSecureResponseUrl(
        { url: "https://evil.example/x" },
        "generativelanguage.googleapis.com",
      ),
    ).toThrow(/unexpected host/);
    expect(() =>
      assertSecureResponseUrl({ url: "https://evil.example/x" }),
    ).not.toThrow();
  });
});
