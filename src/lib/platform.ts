export type DesktopOS = "macos" | "windows" | "other";

/**
 * Detects the desktop OS from standard navigator fields. Kept as a pure
 * function so it can be unit-tested without touching the global navigator.
 */
export function detectOS(userAgent: string, platform = ""): DesktopOS {
  if (/mac/i.test(platform) || /Macintosh|Mac OS X/i.test(userAgent)) {
    return "macos";
  }
  if (/win/i.test(platform) || /Windows/i.test(userAgent)) {
    return "windows";
  }
  return "other";
}

export function currentOS(): DesktopOS {
  if (typeof navigator === "undefined") return "other";
  return detectOS(navigator.userAgent, navigator.platform ?? "");
}

export function isMacOS(): boolean {
  return currentOS() === "macos";
}
