import { translate, type MessageKey } from "@/lib/i18n";
import type { Language } from "@/types";

const PRESET_NAMES: Record<string, string> = {
  "cat-inbox": "Inbox",
  "cat-study": "Study",
  "cat-work": "Work",
  "cat-personal": "Personal",
  "cat-health": "Health",
};

const PRESET_KEYS: Record<string, MessageKey> = {
  "cat-inbox": "category.builtin.inbox",
  "cat-study": "category.builtin.study",
  "cat-work": "category.builtin.work",
  "cat-personal": "category.builtin.personal",
  "cat-health": "category.builtin.health",
};

/**
 * Preset categories ship with English names in the database. Display them in
 * the current language while they still have their untouched default name;
 * renamed presets and custom categories keep whatever the user typed.
 */
export function categoryDisplayName(
  category: { id: string; name: string; isDefault: boolean },
  language: Language,
): string {
  const key = PRESET_KEYS[category.id];
  if (key && category.isDefault && PRESET_NAMES[category.id] === category.name) {
    return translate(language, key);
  }
  return category.name;
}
