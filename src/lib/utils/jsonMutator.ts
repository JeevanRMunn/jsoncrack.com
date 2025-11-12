import { applyEdits, modify, type JSONPath } from "jsonc-parser";

/**
 * Update a JSON string at a given JSONPath and return the updated JSON string.
 * Keeps formatting (2 spaces, LF) and creates missing segments if needed.
 */
export function updateJsonAtPath(json: string, path: JSONPath, value: unknown): string {
  try {
    const edits = modify(json, path, value, {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
      getInsertionIndex: () => -1,
      isArrayInsertion: false,
    } as any);

    return applyEdits(json, edits);
  } catch (e) {
    // If anything goes wrong, just return original JSON
    console.warn("updateJsonAtPath failed", e);
    return json;
  }
}

/**
 * Parse input string into a typed JSON value using the original type as a hint.
 * - string: returns the raw text
 * - number: parseFloat
 * - boolean: "true"/"false"
 * - null: returns null for empty input or "null"
 * - fallback: try JSON.parse, otherwise original string
 */
export function coerceInputValue(input: string, originalType: string | undefined): any {
  const trimmed = input.trim();

  switch (originalType) {
    case "string":
      return trimmed;
    case "number": {
      const n = Number(trimmed);
      return isNaN(n) ? trimmed : n;
    }
    case "boolean":
      return trimmed.toLowerCase() === "true";
    default: {
      if (trimmed.toLowerCase() === "null") return null;
      try {
        return JSON.parse(trimmed);
      } catch {
        return trimmed;
      }
    }
  }
}
