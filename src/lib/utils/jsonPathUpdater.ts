/**
 * Update a value in JSON at a specific path and return the updated JSON string
 * @param jsonString - The JSON string to update
 * @param path - Array of keys/indices to the target location (e.g., ["fruits", 0, "name"])
 * @param value - The new value to set
 * @returns Updated JSON string, or null if update failed
 */
export const updateJsonAtPath = (
  jsonString: string,
  path: (string | number)[] | undefined,
  value: unknown
): string | null => {
  try {
    const json = JSON.parse(jsonString);

    if (!path || path.length === 0) {
      // Update root value
      return JSON.stringify(value, null, 2);
    }

    // Navigate to the parent of the target
    let current = json;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      if (current[key] === undefined) {
        return null; // Path doesn't exist
      }
      current = current[key];
    }

    // Update the target
    const lastKey = path[path.length - 1];
    current[lastKey] = value;

    return JSON.stringify(json, null, 2);
  } catch (error) {
    console.error("Error updating JSON:", error);
    return null;
  }
};

/**
 * Extract the value from JSON at a specific path
 * @param json - Parsed JSON object
 * @param path - Array of keys/indices to the target location
 * @returns The value at the path, or undefined if not found
 */
export const getValueAtPath = (
  json: unknown,
  path: (string | number)[] | undefined
): unknown => {
  if (!path || path.length === 0) {
    return json;
  }

  let current = json;
  for (const key of path) {
    if (current && typeof current === "object" && key in current) {
      current = current[key];
    } else {
      return undefined;
    }
  }

  return current;
};

/**
 * Parse node text data into an editable object
 * @param nodeText - Array of text objects from node data
 * @returns Object with key-value pairs for editing
 */
export const parseNodeDataToObject = (
  nodeText: Array<any>
): Record<string, string> => {
  const obj: Record<string, string> = {};

  nodeText.forEach((row: any) => {
    if (row.type !== "array" && row.type !== "object" && row.key) {
      obj[row.key] = String(row.value ?? "");
    }
  });

  return obj;
};
