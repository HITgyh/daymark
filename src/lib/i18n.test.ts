import { describe, expect, it } from "vitest";

import { categoryDisplayName } from "@/lib/categories";
import { translate } from "@/lib/i18n";
import { makeCategory } from "@/test/fixtures";

describe("i18n", () => {
  it("translates and interpolates messages in both languages", () => {
    expect(translate("en", "widget.completedProgress", { done: 1, total: 3 })).toBe(
      "1 / 3 completed",
    );
    expect(translate("zh", "widget.completedProgress", { done: 1, total: 3 })).toBe(
      "已完成 1 / 3",
    );
    expect(
      translate("zh", "task.overdueDays", { days: 2 }),
    ).toBe("已逾期 2 天");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(translate("en", "task.due", {})).toBe("Due {date}");
  });

  it("localizes untouched preset categories and keeps custom names", () => {
    expect(categoryDisplayName(makeCategory(), "zh")).toBe("收件箱");
    expect(categoryDisplayName(makeCategory(), "en")).toBe("Inbox");
    expect(
      categoryDisplayName(
        makeCategory({ id: "cat-work", name: "Work", color: "#6F72C9" }),
        "zh",
      ),
    ).toBe("工作");
    expect(
      categoryDisplayName(makeCategory({ name: "My list", isDefault: false }), "zh"),
    ).toBe("My list");
    expect(
      categoryDisplayName(
        makeCategory({ id: "cat-inbox", name: "Custom inbox" }),
        "zh",
      ),
    ).toBe("Custom inbox");
  });
});
