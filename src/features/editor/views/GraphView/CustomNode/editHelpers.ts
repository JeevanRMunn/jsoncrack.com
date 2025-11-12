import useJson from "../../../../../store/useJson";
import useFile from "../../../../../store/useFile";
import type { JSONPath } from "jsonc-parser";

function convertValue(value: string, type: string | undefined) {
  // try to convert based on the expected type
  if (type === "number") {
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  }
  if (type === "boolean") {
    return value === "true";
  }
  if (type === "null") return null;
  if (type === "object" || type === "array") {
    try {
      return JSON.parse(value);
    } catch (err) {
      // fallthrough to string
    }
  }
  // try to detect JSON structure even if type not provided
  if ((value?.startsWith?.("{") || value?.startsWith?.("[")) && (value.includes("\n") || value.includes("{"))) {
    try {
      return JSON.parse(value);
    } catch (err) {
      // fallthrough
    }
  }
  // default to string
  return value;
}

export const setJsonValue = (path: JSONPath | undefined, propKey: string | null, newValue: string, type?: string) => {
  try {
    // Debug: log incoming edit request
    // eslint-disable-next-line no-console
    console.debug("setJsonValue called", { path, propKey, newValue, type });
    const jsonStr = useJson.getState().json || "";
    const parsed = jsonStr ? JSON.parse(jsonStr) : null;

    const converted = convertValue(newValue, type);

    // if parsed is null (empty), just set to converted value
    if (parsed === null) {
      useJson.getState().setJson(JSON.stringify(converted, null, 2));
      return;
    }

    // If no path provided, operate at root
    if (!path || path.length === 0) {
      if (propKey) {
        // ensure root is object
        if (typeof parsed !== "object" || Array.isArray(parsed)) return;
        (parsed as any)[propKey] = converted;
      } else {
        // replace root
        useJson.getState().setJson(JSON.stringify(converted, null, 2));
        return;
      }
    } else {
      // traverse to parent of target
      let parent: any = parsed;
      for (let i = 0; i < path.length - 1; i++) {
        const seg = path[i] as any;
        if (parent[seg] === undefined) parent[seg] = {};
        parent = parent[seg];
      }

      const last = path[path.length - 1] as any;

      if (propKey) {
        // target should be an object
        const target = parent[last];
        if (typeof target !== "object" || target === null) return;
        target[propKey] = converted;
      } else {
        // set the last segment value
        parent[last] = converted;
      }
    }

    const out = JSON.stringify(parsed, null, 2);
    useJson.getState().setJson(out);
    // Also update the editor contents on the left so the text editor reflects the change
    try {
      useFile.setState({ contents: out, hasChanges: true });
    } catch (err) {
      // ignore
    }
    // Debug: log resulting json fragment
    // eslint-disable-next-line no-console
    console.debug("setJsonValue wrote json; sample:", out.slice(0, 200));
  } catch (err) {
    // fallback: do nothing
    // console.error("Failed to set JSON value", err);
  }
};
