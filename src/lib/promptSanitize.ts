/**
 * Input sanitization utilities for AI prompt injection prevention.
 *
 * User-provided text (task titles, file names, content) can contain
 * adversarial instructions that attempt to override the system prompt.
 * These utilities neutralize such attacks before the text reaches the LLM.
 */

const MAX_PROMPT_INPUT_LENGTH = 2000;
const MAX_CONTENT_LENGTH = 4000;

/**
 * Strips control characters and zero-width Unicode that can be used
 * to hide injected instructions from visual inspection.
 */
function stripControlChars(input: string): string {
  // Remove control chars (U+0000–U+001F, U+007F–U+009F)
  // Remove zero-width characters (U+200B–U+200F, U+2028–U+202F, U+FEFF)
  return input.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\uFEFF]/g, "");
}

/**
 * Escapes characters that could break out of a quoted prompt context.
 */
function escapeForPrompt(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, " ")
    .replace(/\r/g, "")
    .replace(/\t/g, " ");
}

/**
 * Sanitize text intended for insertion into an LLM prompt.
 *
 * - Strips control / zero-width characters
 * - Truncates to MAX_PROMPT_INPUT_LENGTH
 * - Escapes quote characters to prevent prompt breakout
 */
export function sanitizePromptInput(input: string): string {
  if (!input || typeof input !== "string") return "";
  let clean = stripControlChars(input);
  clean = escapeForPrompt(clean);
  if (clean.length > MAX_PROMPT_INPUT_LENGTH) {
    clean = clean.slice(0, MAX_PROMPT_INPUT_LENGTH);
  }
  return clean.trim();
}

/**
 * Sanitize user-provided content (e.g. document text) for the analyze endpoint.
 *
 * Longer limit than prompt inputs, but still truncated to prevent token overflow.
 * Only strips control characters — does NOT escape quotes since the content
 * is sent as a separate message, not interpolated into a quoted string.
 */
export function sanitizeContent(input: string): string {
  if (!input || typeof input !== "string") return "";
  let clean = stripControlChars(input);
  if (clean.length > MAX_CONTENT_LENGTH) {
    clean = clean.slice(0, MAX_CONTENT_LENGTH);
  }
  return clean;
}

/**
 * Sanitize a file name for safe inclusion in prompts.
 *
 * Strips path separators and control characters, truncates to 100 chars.
 */
export function sanitizeFileName(input: string): string {
  if (!input || typeof input !== "string") return "";
  let clean = stripControlChars(input);
  // Remove path separators to prevent path traversal leaking into prompts
  clean = clean.replace(/[/\\]/g, "_");
  if (clean.length > 100) {
    clean = clean.slice(0, 100);
  }
  return clean.trim();
}

/**
 * Safe JSON.parse with a default fallback.
 *
 * Used to parse LLM-generated JSON which may be malformed.
 * Returns the default value instead of throwing.
 */
export function safeParseLLMJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
