import { create } from "zustand";

export interface NodeEditState {
  editingNodeId: string | null;
  editValue: string;
  originalValue: string;
  isEditing: boolean;
}

export interface NodeEditActions {
  startEdit: (nodeId: string, value: string) => void;
  cancelEdit: () => void;
  updateEditValue: (value: string) => void;
  endEdit: () => void;
}

const initialState: NodeEditState = {
  editingNodeId: null,
  editValue: "",
  originalValue: "",
  isEditing: false,
};

export const useNodeEdit = create<NodeEditState & NodeEditActions>(set => ({
  ...initialState,
  startEdit: (nodeId: string, value: string) => {
    set({
      editingNodeId: nodeId,
      editValue: String(value),
      originalValue: String(value),
      isEditing: true,
    });
  },
  cancelEdit: () => {
    set({
      editingNodeId: null,
      editValue: "",
      originalValue: "",
      isEditing: false,
    });
  },
  updateEditValue: (value: string) => {
    set({ editValue: value });
  },
  endEdit: () => {
    set({
      editingNodeId: null,
      editValue: "",
      originalValue: "",
      isEditing: false,
    });
  },
}));

export default useNodeEdit;
