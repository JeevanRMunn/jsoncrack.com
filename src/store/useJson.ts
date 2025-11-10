import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";

interface JsonActions {
  setJson: (json: string, updateEditor?: boolean) => void;
  getJson: () => string;
  clear: () => void;
}

const initialStates = {
  json: "{}",
  loading: true,
};

export type JsonStates = typeof initialStates;

const useJson = create<JsonStates & JsonActions>()((set, get) => ({
  ...initialStates,
  getJson: () => get().json,
  setJson: (json, updateEditor = false) => {
    set({ json, loading: false });
    useGraph.getState().setGraph(json);
    
    // Update the text editor if requested
    if (updateEditor) {
      // Dynamically import to avoid circular dependency
      import("./useFile").then(({ default: useFile }) => {
        useFile.getState().setContents({ contents: json, hasChanges: true, skipUpdate: true });
      });
    }
  },
  clear: () => {
    set({ json: "", loading: false });
    useGraph.getState().clearGraph();
  },
}));

export default useJson;
