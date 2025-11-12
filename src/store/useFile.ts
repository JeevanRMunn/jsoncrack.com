import debounce from "lodash.debounce";
import { event as gaEvent } from "nextjs-google-analytics";
import { toast } from "react-hot-toast";
import { create } from "zustand";
import exampleJson from "../data/example.json";
import { FileFormat } from "../enums/file.enum";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";
import { isIframe } from "../lib/utils/helpers";
import { contentToJson, jsonToContent } from "../lib/utils/jsonAdapter";
import useConfig from "./useConfig";
import useJson from "./useJson";

const defaultJson = JSON.stringify(exampleJson, null, 2);

type SetContents = {
  contents?: string;
  hasChanges?: boolean;
  skipUpdate?: boolean;
  format?: FileFormat;
};

type Query = string | string[] | undefined;

interface JsonActions {
  getContents: () => string;
  getFormat: () => FileFormat;
  getHasChanges: () => boolean;
  setError: (error: string | null) => void;
  setHasChanges: (hasChanges: boolean) => void;
  setContents: (data: SetContents) => void;
  fetchUrl: (url: string) => void;
  setFormat: (format: FileFormat) => void;
  clear: () => void;
  setFile: (fileData: File) => void;
  setJsonSchema: (jsonSchema: object | null) => void;
  checkEditorSession: (url: Query, widget?: boolean) => void;
    updateJsonAtPath: (
    path: string | Array<string | number>,
    value: unknown,
    createMissing?: boolean
  ) => Promise<void>;
}

export type File = {
  id: string;
  views: number;
  owner_email: string;
  name: string;
  content: string;
  private: boolean;
  format: FileFormat;
  created_at: string;
  updated_at: string;
};

const initialStates = {
  fileData: null as File | null,
  format: FileFormat.JSON,
  contents: defaultJson,
  error: null as any,
  hasChanges: false,
  jsonSchema: null as object | null,
};

export type FileStates = typeof initialStates;

const isURL = (value: string) => {
  return /(https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9]+\.[^\s]{2,}|www\.[a-zA-Z0-9]+\.[^\s]{2,})/gi.test(
    value
  );
};

const debouncedUpdateJson = debounce((value: unknown) => {
  useGraph.getState().setLoading(true);
  useJson.getState().setJson(JSON.stringify(value, null, 2));
}, 400);

const useFile = create<FileStates & JsonActions>()((set, get) => ({
  ...initialStates,
  clear: () => {
    set({ contents: "" });
    useJson.getState().clear();
  },
  setJsonSchema: jsonSchema => set({ jsonSchema }),
  setFile: fileData => {
    set({ fileData, format: fileData.format || FileFormat.JSON });
    get().setContents({ contents: fileData.content, hasChanges: false });
    gaEvent("set_content", { label: fileData.format });
  },
  getContents: () => get().contents,
  getFormat: () => get().format,
  getHasChanges: () => get().hasChanges,
  setFormat: async format => {
    try {
      const prevFormat = get().format;

      set({ format });
      const contentJson = await contentToJson(get().contents, prevFormat);
      const jsonContent = await jsonToContent(JSON.stringify(contentJson, null, 2), format);

      get().setContents({ contents: jsonContent });
    } catch (error) {
      get().clear();
      console.warn("The content was unable to be converted, so it was cleared instead.");
    }
  },
  setContents: async ({ contents, hasChanges = true, skipUpdate = false, format }) => {
    try {
      set({
        ...(contents && { contents }),
        error: null,
        hasChanges,
        format: format ?? get().format,
      });

      const isFetchURL = window.location.href.includes("?");
      const json = await contentToJson(get().contents, get().format);

      if (!useConfig.getState().liveTransformEnabled && skipUpdate) return;

      if (get().hasChanges && contents && contents.length < 80_000 && !isIframe() && !isFetchURL) {
        sessionStorage.setItem("content", contents);
        sessionStorage.setItem("format", get().format);
        set({ hasChanges: true });
      }

      debouncedUpdateJson(json);
    } catch (error: any) {
      if (error?.mark?.snippet) return set({ error: error.mark.snippet });
      if (error?.message) set({ error: error.message });
      useJson.setState({ loading: false });
      useGraph.setState({ loading: false });
    }
  },
  setError: error => set({ error }),
  setHasChanges: hasChanges => set({ hasChanges }),
  updateJsonAtPath: async (path, value, createMissing = true) => {
    try {
      // normalize path to array of keys/indexes
      const toPathArray = (p: string | Array<string | number>) => {
        if (Array.isArray(p)) return p as Array<string | number>;
        // convert bracket notation to dot notation: a[0].b -> a.0.b
        const replaced = p.replace(/\[(\d+)\]/g, ".$1");
        return replaced
          .split('.')
          .filter(Boolean)
          .map(segment => (/^\d+$/.test(segment) ? Number(segment) : segment));
      };

      const setValueAtPath = (
        obj: any,
        pathArr: Array<string | number>,
        val: unknown,
        createMiss: boolean
      ) => {
        if (!pathArr.length) return val;
        let cur = obj;
        for (let i = 0; i < pathArr.length; i++) {
          const key = pathArr[i];
          const isLast = i === pathArr.length - 1;

          if (isLast) {
            // If the current value is an object and the new value is an object,
            // merge them to preserve children
            if (typeof cur[key as any] === 'object' && cur[key as any] !== null &&
                typeof val === 'object' && val !== null && !Array.isArray(val)) {
              cur[key as any] = { ...cur[key as any], ...val };
            } else {
              // Otherwise just set the new value
              cur[key as any] = val;
            }
            return;
          }

          // ensure next container exists
          if (typeof cur[key as any] === "undefined") {
            if (!createMiss) return;
            const nextKey = pathArr[i + 1];
            cur[key as any] = typeof nextKey === "number" ? [] : {};
          }

          cur = cur[key as any];
          // if cur is primitive, cannot descend
          if (cur === null || (typeof cur !== "object" && !Array.isArray(cur))) return;
        }
      };

      const pathArr = toPathArray(path);
      const format = get().format;
      const obj = (await contentToJson(get().contents, format)) as any;

      setValueAtPath(obj, pathArr, value, createMissing);

      const jsonStr = JSON.stringify(obj, null, 2);
      const content = await jsonToContent(jsonStr, format);

      // persist via existing setter
      get().setContents({ contents: content, hasChanges: true });
    } catch (error: any) {
      if (error?.message) set({ error: error.message });
      else set({ error: "Failed to update path" });
    }
  },
  fetchUrl: async url => {
    try {
      const res = await fetch(url);
      const json = await res.json();
      const jsonStr = JSON.stringify(json, null, 2);

      get().setContents({ contents: jsonStr });
      return useJson.setState({ json: jsonStr, loading: false });
    } catch (error) {
      get().clear();
      toast.error("Failed to fetch document from URL!");
    }
  },
  checkEditorSession: (url, widget) => {
    if (url && typeof url === "string" && isURL(url)) {
      return get().fetchUrl(url);
    }

    let contents = defaultJson;
    const sessionContent = sessionStorage.getItem("content") as string | null;
    const format = sessionStorage.getItem("format") as FileFormat | null;
    if (sessionContent && !widget) contents = sessionContent;

    if (format) set({ format });
    get().setContents({ contents, hasChanges: false });
  },
}));

export default useFile;
