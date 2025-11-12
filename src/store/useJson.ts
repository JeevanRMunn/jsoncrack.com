import type { JSONPath } from "jsonc-parser";
import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import useFile from "./useFile";
import type { NodeRow } from "../types/graph";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateNodeRows: (
    path: JSONPath | undefined,
    rows: Array<{ key: NodeRow["key"]; value: string | number | boolean | null }>
  ) => void;
}

const initialStates = {
  json: "{}",
  loading: true,
};

export type JsonStates = typeof initialStates;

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
  updateNodeRows: (path, rows) => {
    const currentJson = get().json;
    let draft: any;

    try {
      draft = JSON.parse(currentJson);
    } catch (error) {
      throw new Error("Invalid JSON source; cannot apply edits.");
    }

    const basePath = path ?? [];
    const setValueAtPath = (targetPath: (string | number)[], value: string | number | boolean | null) => {
      if (targetPath.length === 0) {
        draft = value;
        return;
      }

      let cursor = draft;
      for (let i = 0; i < targetPath.length - 1; i += 1) {
        cursor = cursor?.[targetPath[i]];

        if (cursor === undefined || cursor === null) {
          throw new Error("Unable to locate target path for update.");
        }
      }

      cursor[targetPath[targetPath.length - 1]] = value;
    };

    rows.forEach(row => {
      const targetPath =
        row.key === null ? [...basePath] : [...basePath, row.key as string | number];
      setValueAtPath(targetPath, row.value);
    });

    const updatedJson = JSON.stringify(draft, null, 2);
    set({ json: updatedJson, loading: false });

    const graphStore = useGraph.getState();
    graphStore.setGraph(updatedJson);
    graphStore.setSelectedNodeByPath(path);

    useFile.setState({ contents: updatedJson, hasChanges: true });
  },
}));

export default useJson;
