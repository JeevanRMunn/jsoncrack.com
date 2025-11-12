import { create } from "zustand";
import type { NodeData } from "../../../../../types/graph";

interface NodeEditState {
  editingNodeId: string | null;
  editingValue: string;
  originalValue: string;
  editingNode: NodeData | null;
  editingRowIndex: number | null;
}

interface NodeEditActions {
  startEdit: (node: NodeData, rowIndex: number, value: string) => void;
  setEditingValue: (value: string) => void;
  cancelEdit: () => void;
  saveEdit: () => { node: NodeData; rowIndex: number; value: string } | null;
  isEditing: (nodeId: string) => boolean;
}

const initialState: NodeEditState = {
  editingNodeId: null,
  editingValue: "",
  originalValue: "",
  editingNode: null,
  editingRowIndex: null,
};

export const useNodeEdit = create<NodeEditState & NodeEditActions>((set, get) => ({
  ...initialState,
  startEdit: (node: NodeData, rowIndex: number, value: string) => {
    set({
      editingNodeId: node.id,
      editingNode: node,
      editingRowIndex: rowIndex,
      editingValue: String(value),
      originalValue: String(value),
    });
  },
  setEditingValue: (value: string) => {
    set({ editingValue: value });
  },
  cancelEdit: () => {
    set(initialState);
  },
  saveEdit: () => {
    const state = get();
    if (
      state.editingNodeId &&
      state.editingNode &&
      state.editingRowIndex !== null &&
      state.editingValue !== state.originalValue
    ) {
      const result = {
        node: state.editingNode,
        rowIndex: state.editingRowIndex,
        value: state.editingValue,
      };
      set(initialState);
      return result;
    }
    set(initialState);
    return null;
  },
  isEditing: (nodeId: string) => {
    return get().editingNodeId === nodeId;
  },
}));
