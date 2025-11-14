import { modify, applyEdits } from "jsonc-parser";

export function parseEditedValue(input: string, originalType?: string) {
  const trimmed = input?.trim();

  if (originalType === "string") return String(input);

  if (trimmed === "null") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;

  // number detection
  if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    try {
      return Number(trimmed);
    } catch (e) {
      return String(input);
    }
  }

  // try JSON parse for arrays or objects
  if (trimmed && (trimmed.startsWith("[") || trimmed.startsWith("{"))) {
    try {
      return JSON.parse(trimmed);
    } catch (e) {
      // fallthrough to string
    }
  }

  // fallback to string
  return String(input);
}

export function updateJsonAtPath(json: string, path: Array<string | number>, value: unknown) {
  try {
    const edits = modify(json, path as any, value, {
      formattingOptions: { insertSpaces: true, tabSize: 2 },
    });

    const newJson = applyEdits(json, edits);
    return newJson;
  } catch (e) {
    // rethrow so callers can show errors
    throw e;
  }
}

export default updateJsonAtPath;
