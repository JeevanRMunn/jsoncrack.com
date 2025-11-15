import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import useFile from "./useFile";


interface JsonActions {
  setJson: (json: string) => void;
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

  setJson: json => {
    // 1) store JSON string here
    set({ json, loading: false });

    // 2) update graph from this JSON
    useGraph.getState().setGraph(json);

    // 3) update left editor text without re-triggering JSON->graph loop
    const { setContents } = useFile.getState();
    setContents({
      contents: json,
      hasChanges: false,  // this is just “clean” state from graph edit
      skipUpdate: true,   // ⬅️ important: don't call debouncedUpdateJson
    });
  },

  clear: () => {
    set({ json: "", loading: false });
    useGraph.getState().clearGraph();

    // also clear editor, but again, don't loop back
    const { setContents } = useFile.getState();
    setContents({
      contents: "",
      hasChanges: false,
      skipUpdate: true,
    });
  },
}));


export default useJson;
