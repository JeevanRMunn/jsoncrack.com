/**
 * Updates a value in a JSON object at the specified path
 * @param json - The JSON object to update
 * @param path - The JSONPath array indicating where to update (e.g., ["user", "name"])
 * @param newValue - The new value to set
 * @returns The updated JSON object
 */
export const updateJsonByPath = (json: object, path: any[], newValue: any): object => {
  if (!path || path.length === 0) {
    return newValue;
  }

  // Deep clone to avoid mutating the original
  const result = JSON.parse(JSON.stringify(json));

  let current = result;

  // Navigate to the parent of the target
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!(key in current)) {
      return result; // Path doesn't exist, return unchanged
    }
    current = current[key];
  }

  // Set the value at the final key
  const lastKey = path[path.length - 1];
  current[lastKey] = newValue;

  return result;
};
