import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateAt: (path: (string | number)[], newValue: any) => void;
}

const initialStates = {
  json: "{}",
  loading: true,
};

const updateAt = (obj: any, path: (string | number)[], newValue: any): any => {
  if (!path.length) {
    return newValue
  };

  const [head, ...tail] = path;

  if (Array.isArray(obj)) {
    const next = [...obj];
    next[head as number] = updateAt(obj[head as number], tail, newValue);
    return next;
  } 
  else {
    const next = { ...obj };
    next[head] = updateAt(obj?.[head], tail, newValue);
    return next;
  }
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

  updateAt: (path, newValue) => {
    const parsed = JSON.parse(get().json);
    const updated = updateAt(parsed, path, newValue);
    const newJson = JSON.stringify(updated, null, 2);
    set({ json : newJson, loading: false });

    useGraph.getState().setGraph(newJson);

    const useFile = require("./useFile").default;
    useFile.getState().setContents({ contents: newJson, hasChanges: true, skipUpdate: true });
  },
}));

export default useJson;
