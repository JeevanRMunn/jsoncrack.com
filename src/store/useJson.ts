import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import useFile from "./useFile";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateNodeByPath: (path: (string | number)[], newValue: any) => void;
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
  updateNodeByPath: (path, newValue) => {
    try {
      const json = JSON.parse(get().json);
      let current = json;

      // Navigate to parent of the target node
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }

      // Update the target node
      if (path.length > 0) {
        current[path[path.length - 1]] = newValue;
      } else {
        // Root level update
        const updatedJson = JSON.stringify(newValue, null, 2);
        set({ json: updatedJson, loading: false });
        useGraph.getState().setGraph(updatedJson);
        useFile.getState().setContents({ contents: updatedJson, hasChanges: true });
        return;
      }

      const updatedJson = JSON.stringify(json, null, 2);
      set({ json: updatedJson, loading: false });
      useGraph.getState().setGraph(updatedJson);
      // Also update the file contents so the left editor updates
      useFile.getState().setContents({ contents: updatedJson, hasChanges: true });
    } catch (error) {
      console.error("Error updating node by path:", error);
    }
  },
}));

export default useJson;
