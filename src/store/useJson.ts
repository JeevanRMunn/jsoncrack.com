import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import useFile from "./useFile";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateNode: (path: Array<string | number> | undefined, value: any) => void;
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
  updateNode: (path, value) => {
    try {
      const current = get().json || "{}";
      let parsed = JSON.parse(current);

      if (!path || path.length === 0) {
        parsed = value;
      } else {
        let target: any = parsed;
        for (let i = 0; i < path.length; i++) {
          const seg = path[i] as any;
          if (i === path.length - 1) {
            if (Array.isArray(target) && typeof seg === "number") {
              target[seg] = value;
            } else {
              target[seg] = value;
            }
          } else {
            if (typeof target[seg] === "undefined") {
              const nextSeg = path[i + 1];
              target[seg] = typeof nextSeg === "number" ? [] : {};
            }
            target = target[seg];
          }
        }
      }

      const updated = JSON.stringify(parsed, null, 2);
      set({ json: updated, loading: false });
      try {
        useFile.setState({ contents: updated, hasChanges: true });
        if (typeof window !== "undefined") {
          sessionStorage.setItem("content", updated);
          sessionStorage.setItem("format", useFile.getState().format);
        }
      } catch (e) { }
      useGraph.getState().setGraph(updated);
    } catch (e) {
      console.error("Failed to update node:", e);
    }
  },
  clear: () => {
    set({ json: "", loading: false });
    useGraph.getState().clearGraph();
  },
}));

export default useJson;
