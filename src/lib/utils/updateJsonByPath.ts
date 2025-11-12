/**
 * Updates a JSON object at a given JSONPath with new values.
 * Handles immutable updates to maintain React best practices.
 */
import type { JSONPath } from "jsonc-parser";

interface UpdatePayload {
  [key: string]: string | number | boolean | null;
}

/**
 * Updates JSON at a specific path with new values.
 * @param jsonString - Original JSON string
 * @param path - JSONPath array (e.g., ["users", 0, "name"])
 * @param updates - Object with key-value pairs to update
 * @returns Updated JSON string
 */
export function updateJsonByPath(
  jsonString: string,
  path: JSONPath | undefined,
  updates: UpdatePayload
): string {
  try {
    const json = JSON.parse(jsonString);

    if (!path || path.length === 0) {
      // Root level update
      const updated = { ...json, ...updates };
      return JSON.stringify(updated, null, 2);
    }

    // Deep clone to avoid mutations
    const updated = JSON.parse(JSON.stringify(json));

    // Navigate to the target object
    let current = updated;
    for (let i = 0; i < path.length - 1; i++) {
      const segment = path[i];
      if (!(segment in current)) {
        throw new Error(`Invalid path: ${path.join(".")}`);
      }
      current = current[segment];
    }

    // Apply updates to the target object
    const lastSegment = path[path.length - 1];
    if (typeof current === "object" && current !== null) {
      const targetObj = current[lastSegment];
      if (typeof targetObj === "object" && targetObj !== null && !Array.isArray(targetObj)) {
        // Apply updates to the nested object
        Object.assign(targetObj, updates);
      }
    }

    return JSON.stringify(updated, null, 2);
  } catch (error) {
    console.error("Error updating JSON by path:", error);
    throw error;
  }
}
