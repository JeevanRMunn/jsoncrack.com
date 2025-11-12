import create from "zustand";
import useFile from "./useFile";
import toast from "react-hot-toast";

type EditorState = {
  isEditing: boolean;
  draft: string;
  startEditing: () => void;
  setDraft: (d: string) => void;
  save: () => void;
  cancel: () => void;
};

const useEditor = create<EditorState>((set, get) => ({
  isEditing: false,
  draft: "",
  startEditing: () => {
    const contents = useFile.getState().getContents();
    set({ isEditing: true, draft: contents ?? "" });
  },
  setDraft: (d: string) => set({ draft: d }),
  save: () => {
    try {
      // validate only when content is JSON (adjust if you store format separately)
      JSON.parse(get().draft);
      // update central file store — other stores should react to this update
      useFile.getState().setContents({ contents: get().draft, hasChanges: false });
      set({ isEditing: false, draft: "" });
      toast.success("Saved changes");
    } catch (err) {
      toast.error("Invalid JSON — fix errors before saving");
    }
  },
  cancel: () => {
    // simply close editor and reset draft; avoid extra toast
    set({ isEditing: false, draft: "" });
  },
}));

export default useEditor;