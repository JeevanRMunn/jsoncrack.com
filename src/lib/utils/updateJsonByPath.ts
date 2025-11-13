import type { JSONPath } from "jsonc-parser";

/**
 * Updates a JSON object at the given path with new data.
 * @param json - The JSON string to update
 * @param path - The JSONPath array (e.g., ["users", 0, "name"])
 * @param key - The specific key to update (for objects with multiple fields)
 * @param newValue - The new value to set
 * @returns Updated JSON string
 */
export function updateJsonByPath(
  json: string,
  path: JSONPath | undefined,
  key: string | null | undefined,
  newValue: any
): string {
  try {
    const parsed = JSON.parse(json);

    // If no path, return original
    if (!path || path.length === 0) {
      if (key) {
        parsed[key] = newValue;
      }
      return JSON.stringify(parsed);
    }

    // Navigate to the parent object
    let current = parsed;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
      if (current === null || current === undefined) {
        return json; // Path doesn't exist
      }
    }

    // Update the final key
    const finalKey = path[path.length - 1];
    if (typeof current === "object" && current !== null) {
      current[finalKey] = newValue;
    }

    return JSON.stringify(parsed);
  } catch (error) {
    console.error("Error updating JSON by path:", error);
    return json;
  }
}

/**
 * Get the current value at a given path
 */
export function getValueAtPath(json: string, path: JSONPath | undefined): any {
  try {
    const parsed = JSON.parse(json);

    if (!path || path.length === 0) {
      return parsed;
    }

    let current = parsed;
    for (const segment of path) {
      current = current[segment];
      if (current === null || current === undefined) {
        return undefined;
      }
    }

    return current;
  } catch (error) {
    console.error("Error getting value at path:", error);
    return undefined;
  }
}
