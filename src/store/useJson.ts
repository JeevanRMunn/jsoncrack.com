import { create } from "zustand";
import type { JSONPath } from "jsonc-parser";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import type { NodeRow } from "../types/graph";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateNodeAtPath: (path: JSONPath | undefined, nodeRows: NodeRow[]) => void;
}

const initialStates = {
  json: "{}",
  loading: true,
};

export type JsonStates = typeof initialStates;

const parseRowValue = (row: NodeRow) => {
  const raw = row.value;
  if (raw === null) return null;

  // If already a number, boolean, leave as is
  if (typeof raw === "number" || typeof raw === "boolean") return raw;

  const str = String(raw).trim();

  try {
    if (row.type === "number") return Number(str);
    if (row.type === "boolean") return str === "true";
    if (row.type === "null") return null;
    if (row.type === "object" || row.type === "array") {
      // Try to parse JSON for complex types, fallback to string
      return JSON.parse(str);
    }
  } catch (e) {
    // fallthrough to return string
  }

  // default: string
  return str;
};

const useJson = create<JsonStates & JsonActions>()((set, get) => ({
  ...initialStates,
  getJson: () => get().json,
  setJson: json => {
    set({ json, loading: false });
    useGraph.getState().setGraph(json);
  },
  clear: () => {
    set({ json: "", loading: false });
    useGraph.getState().clearGraph();
  },

  updateNodeAtPath: (path, nodeRows) => {
    try {
      const current = get().json || "{}";
      const currentJson = JSON.parse(current);

      // helper to navigate to parent container
      const navigateToParent = (p: JSONPath | undefined) => {
        if (!p || p.length === 0) return { parent: null, key: null };
        let target: any = currentJson;
        for (let i = 0; i < p.length - 1; i++) {
          const seg = p[i] as any;
          if (target[seg] === undefined) throw new Error("Path does not exist");
          target = target[seg];
        }
        return { parent: target, key: p[p.length - 1] } as { parent: any; key: any };
      };

      // If path is undefined or empty, we're editing the root
      if (!path || path.length === 0) {
        if (nodeRows.length === 1 && !nodeRows[0].key) {
          // primitive root
          const newRoot = parseRowValue(nodeRows[0]);
          const updatedJson = JSON.stringify(newRoot, null, 2);
          set({ json: updatedJson, loading: false });
          useGraph.getState().setGraph(updatedJson);
          return updatedJson;
        }

        // root object: build object from rows
        const obj: any = {};
        nodeRows.forEach(r => {
          if (r.key) obj[r.key] = parseRowValue(r);
        });
        const updatedJson = JSON.stringify(obj, null, 2);
        set({ json: updatedJson, loading: false });
        useGraph.getState().setGraph(updatedJson);
        return updatedJson;
      }

      const { parent, key } = navigateToParent(path);
      if (parent === null) throw new Error("Invalid path");

      const last = key as any;

      if (nodeRows.length === 1 && !nodeRows[0].key) {
        // Primitive value at target
        parent[last] = parseRowValue(nodeRows[0]);
      } else {
        // Ensure target exists as object
        if (parent[last] === undefined || parent[last] === null) parent[last] = {};
        if (typeof parent[last] !== "object") {
          throw new Error("Target node is not an object and cannot accept properties");
        }

        nodeRows.forEach(r => {
          if (!r.key) return;
          // support deletion marker: type === 'delete'
          if ((r as any).type === "delete") {
            delete parent[last][r.key];
          } else {
            parent[last][r.key] = parseRowValue(r);
          }
        });
      }

      const updatedJson = JSON.stringify(currentJson, null, 2);
      set({ json: updatedJson, loading: false });
      useGraph.getState().setGraph(updatedJson);
      return updatedJson;
    } catch (err) {
      // Re-throw or log; callers (UI) should handle user-facing errors
      // We log here for debugging and rethrow
      // eslint-disable-next-line no-console
      console.error("updateNodeAtPath error:", err);
      throw err;
    }
  },
}));

export default useJson;
