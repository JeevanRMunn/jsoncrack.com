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

      // if no path provided, replace root
      if (!path || path.length === 0) {
        parsed = value;
      } else {
        // traverse and ensure intermediate objects/arrays exist
        let target: any = parsed;
        for (let i = 0; i < path.length; i++) {
          const seg = path[i] as any;
          if (i === path.length - 1) {
            // set value on the final segment
            if (Array.isArray(target) && typeof seg === "number") {
              target[seg] = value;
            } else {
              target[seg] = value;
            }
          } else {
            // create container if missing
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
      // also update file contents so text editor and file state reflect changes
      try {
        useFile.setState({ contents: updated, hasChanges: true });
        // also persist to sessionStorage similarly to setContents
        if (typeof window !== "undefined") {
          sessionStorage.setItem("content", updated);
          sessionStorage.setItem("format", useFile.getState().format);
        }
      } catch (e) {
        // ignore if useFile isn't available yet due to circular imports
      }
      // refresh graph
      useGraph.getState().setGraph(updated);
    } catch (e) {
      // if parse failed, do nothing
      // Could extend with user feedback later
      // Keep existing json
      // eslint-disable-next-line no-console
      console.error("Failed to update node:", e);
    }
  },
  clear: () => {
    set({ json: "", loading: false });
    useGraph.getState().clearGraph();
  },
}));

export default useJson;
