import type { JSONPath } from "jsonc-parser";

/**
 * Updates a value in JSON at the specified path
 * @param jsonString - The JSON string to update
 * @param path - JSONPath array (e.g., ["users", 0, "name"])
 * @param newValue - The new value (will be parsed/stringified as needed)
 * @returns Updated JSON string
 */
export function updateJsonByPath(
  jsonString: string,
  path: JSONPath | undefined,
  newValue: any
): string {
  try {
    if (!jsonString || !path || path.length === 0) {
      // Root value update
      if (typeof newValue === "string") {
        return newValue;
      }
      return JSON.stringify(newValue);
    }

    const parsed = JSON.parse(jsonString);
    const updated = updateNestedValue(parsed, path, newValue);
    // Return pretty-printed JSON so editors display nicely
    return JSON.stringify(updated, null, 2);
  } catch (error) {
    console.error("Error updating JSON:", error);
    return jsonString; // Return original if error
  }
}

/**
 * Recursively updates a nested value in an object
 */
function updateNestedValue(obj: any, path: JSONPath, newValue: any): any {
  if (path.length === 0) {
    return newValue;
  }

  const [head, ...tail] = path;

  if (Array.isArray(obj)) {
    const index = typeof head === "number" ? head : parseInt(String(head));
    const copy = [...obj];
    copy[index] = updateNestedValue(copy[index], tail, newValue);
    return copy;
  }

  if (typeof obj === "object" && obj !== null) {
    const key = String(head);
    return {
      ...obj,
      [key]: updateNestedValue(obj[key], tail, newValue),
    };
  }

  return obj;
}

/**
 * Parse a string value to appropriate JSON type
 * @param value - String value to parse
 * @returns Parsed value (string, number, boolean, null, or original string)
 */
export function parseValue(value: string): any {
  const trimmed = value.trim();

  // Check for null
  if (trimmed === "null") return null;

  // Check for boolean
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;

  // Check for number
  if (!isNaN(Number(trimmed)) && trimmed !== "") {
    return Number(trimmed);
  }

  // Try to parse as JSON (for objects/arrays)
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // If not valid JSON, return as string
      return trimmed;
    }
  }

  // Default to string
  return trimmed;
}

/**
 * Detect if a value should be edited as multiline (textarea)
 */
export function shouldUseTextarea(value: any): boolean {
  const str = String(value);
  return str.includes("\n") || str.length > 100 || str.startsWith("{") || str.startsWith("[");
}
