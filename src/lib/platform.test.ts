import { describe, expect, it } from "vitest";

import { detectOS } from "@/lib/platform";

describe("detectOS", () => {
  it("detects macOS from the WKWebView user agent", () => {
    expect(
      detectOS(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)",
        "MacIntel",
      ),
    ).toBe("macos");
  });

  it("detects Windows from the WebView2 user agent", () => {
    expect(
      detectOS(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
        "Win32",
      ),
    ).toBe("windows");
  });

  it("falls back to other for unknown platforms", () => {
    expect(detectOS("Mozilla/5.0 (X11; Linux x86_64)", "Linux x86_64")).toBe(
      "other",
    );
  });
});
