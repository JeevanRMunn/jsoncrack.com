/**
 * Utility function to update JSON content based on a path and new values
 */

export type JSONPath = (string | number)[];

/**
 * Update a value in a JSON object at a given path
 * @param json - JSON object to update
 * @param path - Path to the value to update
 * @param newValue - New value to set
 * @returns Updated JSON object
 */
export function updateJsonAtPath(
  json: Record<string, any>,
  path: JSONPath | undefined,
  newValue: any
): Record<string, any> {
  if (!path || path.length === 0) {
    // Root level update
    try {
      return JSON.parse(newValue);
    } catch {
      return json;
    }
  }

  // Deep clone the JSON object to avoid mutations
  const updated = JSON.parse(JSON.stringify(json));
  let current = updated;

  // Navigate to the parent of the target
  for (let i = 0; i < path.length - 1; i++) {
    const segment = path[i];
    if (!(segment in current)) {
      // Path doesn't exist, can't update
      return json;
    }
    current = current[segment];
  }

  // Update the final key
  const lastKey = path[path.length - 1];
  try {
    // Try to parse newValue as JSON first
    current[lastKey] = JSON.parse(newValue);
  } catch {
    // If it fails, treat it as a string
    current[lastKey] = newValue;
  }

  return updated;
}

/**
 * Get a value from JSON at a given path
 * @param json - JSON object
 * @param path - Path to the value
 * @returns The value at the path or undefined
 */
export function getJsonAtPath(json: Record<string, any>, path: JSONPath | undefined): any {
  if (!path || path.length === 0) {
    return json;
  }

  let current = json;
  for (const segment of path) {
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = current[segment];
  }

  return current;
}

/**
 * Convert updated JSON object back to string
 * @param json - JSON object
 * @returns JSON string with 2-space indentation
 */
export function jsonToString(json: Record<string, any>): string {
  return JSON.stringify(json, null, 2);
}
