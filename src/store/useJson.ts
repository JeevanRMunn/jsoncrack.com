import { create } from "zustand";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import next from "next";

interface JsonActions {
  setJson: (json: string) => void;
  getJson: () => string;
  clear: () => void;
  updateJson: (path: string[], value: any) => void;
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
  updateJson: (path: string[], value: any) => {
    try{
      const currentJson = JSON.parse(get().json);
      let target = currentJson;

      for (let i = 0; i < path.length - 1; i++) {
        const key = /^\d+$/.test(String(path[i])) ? Number(path[i]) : path[i];
        if (target[key] === undefined) {
          const nextKey = path[i + 1];
          target[key] = /^\d+$/.test(String(nextKey)) ? [] : {};
        }
        target = target[path[i]];
      }

      if(path.length > 0){
        const lastKeyRaw = path[path.length - 1];
        const lastKey = /^\d+$/.test(String(lastKeyRaw)) ? Number(lastKeyRaw) : lastKeyRaw;

        const existing = target[lastKey];

        const isPlainObject = (v: any) => 
          v !== null && typeof v === "object" && !Array.isArray(v);

        if (isPlainObject(existing) && isPlainObject(value)) {
          target[lastKey] = { ...existing, ...value };
        } else {
          target[lastKey] = value;
        }
      }

      const newJson = JSON.stringify(currentJson, null, 2);
      set({ json: newJson , loading: false });
      useGraph.getState().setGraph(newJson);
    } catch (error) {
      console.error("Error updating JSON:", error);
    }
  }
}));

export default useJson;
