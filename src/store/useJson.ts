import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import useFile from "./useFile";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateNode: (path: (string | number)[], newData: any) => void;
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
  updateNode: (path: (string | number)[], newData: any, updateJsonEditor = true) => {
    try {
      // Parse the current JSON state
      const jsonState = JSON.parse(get().json);

      // Traverse the JSON object to locate the node
      let current = jsonState;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }

      // Update the node while preserving existing nested data
      const lastKey = path[path.length - 1];
      if (typeof current[lastKey] === "object" && current[lastKey] !== null) {
        current[lastKey] = { ...current[lastKey], ...newData };
      } else {
        current[lastKey] = newData;
      }

      // Convert the updated JSON object back to a string
      const updatedJsonString = JSON.stringify(jsonState, null, 2);

      console.log("Updated JSON String:", updatedJsonString);

      set({ json: updatedJsonString, loading: false });
      useFile.getState().setContents({ contents: updatedJsonString });
      useGraph.getState().setGraph(updatedJsonString);

      // // Update the graph state
      // useGraph.getState().setGraph(updatedJsonString);

      // // Optionally update the JSON editor
      // if (updateJsonEditor) {
      //   set(state => ({ ...state, json: updatedJsonString, loading: false })); // Force re-render
      // }
    } catch (error) {
      console.error("Failed to update node:", error);
      throw new Error("Invalid path or JSON structure.");
    }
  },
}));

export default useJson;
