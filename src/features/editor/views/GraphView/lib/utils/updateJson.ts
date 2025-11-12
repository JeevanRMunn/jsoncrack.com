import type { JSONPath } from "jsonc-parser";
import type { NodeData } from "../../../../../../types/graph";

/**
 * Updates a value in a JSON object based on a JSONPath
 * @param json - The original JSON object
 * @param path - The path to the value to update
 * @param newValue - The new value
 * @returns Updated JSON object
 */
export const updateJsonByPath = (
  json: Record<string, any>,
  path: JSONPath | undefined,
  newValue: any
): Record<string, any> => {
  if (!path || path.length === 0) return json;

  const deepCopy = JSON.parse(JSON.stringify(json));
  let current = deepCopy;

  // Navigate to the parent of the target
  for (let i = 0; i < path.length - 1; i++) {
    current = current[path[i]];
  }

  // Update the value
  if (path.length > 0) {
    const lastKey = path[path.length - 1];
    const existingValue = current[lastKey];
    const parsedNewValue = tryParseValue(newValue);

    // If both existing and new values are plain objects (not arrays), merge shallowly
    const isPlainObject = (v: any) => v && typeof v === "object" && !Array.isArray(v);
    if (isPlainObject(existingValue) && isPlainObject(parsedNewValue)) {
      current[lastKey] = { ...existingValue, ...parsedNewValue };
    } else {
      // Otherwise, replace as before
      current[lastKey] = parsedNewValue;
    }
  }

  return deepCopy;
};

/**
 * Attempts to parse a string value to its appropriate type
 */
export const tryParseValue = (value: string): any => {
  // If it's already not a string, return as-is (objects/arrays/numbers/etc.)
  if (typeof value !== "string") return value;

  let s = value.trim();
  if (s === "") return "";

  // If the string itself contains JSON (possibly double/stringified), try to parse repeatedly
  const maxDepth = 3; // avoid infinite loops
  let depth = 0;
  while (depth < maxDepth) {
    const trimmed = s.trim();
    if (
      trimmed.startsWith("{") ||
      trimmed.startsWith("[") ||
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      try {
        // If single-quoted, unwrap
        if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
          s = trimmed.slice(1, -1).replace(/\\"/g, '"');
          depth++;
          continue;
        }
        const parsed = JSON.parse(trimmed);
        // If parsing yields a string (double-encoded), continue loop to try again
        if (typeof parsed === "string") {
          s = parsed;
          depth++;
          continue;
        }
        // Success: return parsed non-string value
        return parsed;
      } catch {
        // Not valid JSON at this depth, fall through to primitive parsing
        break;
      }
    }
    break;
  }

  // After attempting JSON parses, check primitives
  if (s === "null") return null;
  if (s === "true") return true;
  if (s === "false") return false;

  // Numbers (integer/float/exp)
  if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
    const n = Number(s);
    if (!Number.isNaN(n)) return n;
  }

  // Fallback: return original input string
  return value;
};

/**
 * Updates a specific row in a node's text array
 */
export const updateNodeRow = (node: NodeData, rowIndex: number, newValue: string): NodeData => {
  const updatedNode = JSON.parse(JSON.stringify(node));
  if (updatedNode.text[rowIndex]) {
    updatedNode.text[rowIndex].value = tryParseValue(newValue);
  }
  return updatedNode;
};
