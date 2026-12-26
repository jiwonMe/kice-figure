// The Korean source text is the message key, so Korean needs no dictionary and
// a missing translation falls back to readable text.
export const locales = ["ko", "en"] as const;
export type Locale = (typeof locales)[number];

let current: Locale = "ko";
let messages: Record<string, string> = {};

export const locale = (): Locale => current;
export const localeTag = (): string => (current === "ko" ? "ko-KR" : "en-US");

export function setLocale(next: Locale, dictionary: Record<string, string> = {}): void {
  current = next;
  messages = dictionary;
}

export const matchLocale = (tag: string | null | undefined): Locale =>
  !tag || tag.toLowerCase().startsWith("ko") ? "ko" : "en";

/**
 * Translate a message. `{0}` is replaced by the first argument, and
 * `{0:layer|layers}` picks a word by whether that argument equals one.
 */
export function t(source: string, ...args: unknown[]): string {
  const message = current === "ko" ? source : (messages[source] ?? source);
  if (!args.length) return message;
  return message.replace(
    /\{(\d+)(?::([^{}|]*)\|([^{}|]*))?\}/g,
    (match, index: string, one?: string, many?: string) => {
      const i = Number(index);
      if (i >= args.length) return match;
      if (one === undefined) return String(args[i]);
      return Number(args[i]) === 1 ? one : (many as string);
    },
  );
}
