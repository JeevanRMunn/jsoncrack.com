import { create } from "zustand";
import type { NodeData, NodeRow } from "../types/graph";
import useGraph from "../features/editor/views/GraphView/stores/useGraph";

type EditItem = {
  id: string; // unique id for the editable field
  label: string | null; // field name
  path: Array<string | number>; // JSON path to the value
  type: NodeRow["type"]; // node type
  value: string; // current edited value (stringified)
  original: string; // original value stringified
  group?: string; // grouping label (e.g., parent property)
};

interface NodeEditState {
  editingNode: NodeData | null;
  editedItems: EditItem[]; // flattened list of editable fields (including nested)
}

interface NodeEditActions {
  startEditNode: (node: NodeData) => void;
  updateEditedValue: (id: string, value: string) => void;
  resetEditedValues: () => void;
  clearEdit: () => void;
}

const initialStates: NodeEditState = {
  editingNode: null,
  editedItems: [],
};

const makeId = (parts: Array<string | number>) => parts.join("|");

// Recursively collect primitive fields from a node and its referenced child nodes
const collectFields = (node: NodeData, parentGroup: string | undefined): EditItem[] => {
  const graphNodes = useGraph.getState().nodes;
  const items: EditItem[] = [];

  node.text.forEach((row, index) => {
    const key = row.key ?? `_index_${index}`;
    const basePath = (node.path ?? []).slice();
    const path = [...basePath, row.key ?? index];

    if (row.type !== "object" && row.type !== "array") {
      const valueStr = String(row.value ?? "");
      items.push({
        id: makeId(path),
        label: row.key ?? null,
        path,
        type: row.type,
        value: valueStr,
        original: valueStr,
        group: parentGroup,
      });
    } else {
      // find child nodes referenced by this row (row.to may contain node ids)
      if (row.to && Array.isArray(row.to) && row.to.length > 0) {
        row.to.forEach(targetId => {
          const childNode = graphNodes.find(n => n.id === targetId);
          if (childNode) {
            // use this row.key as group label for child fields
            const groupLabel = row.key ?? key;
            const childItems = collectFields(childNode, groupLabel);
            items.push(...childItems);
          }
        });
      }
    }
  });

  return items;
};

export const useNodeEdit = create<NodeEditState & NodeEditActions>((set) => ({
  ...initialStates,
  startEditNode: (node: NodeData) => {
    // collect editable primitive fields from the node and referenced children
    const items = collectFields(node, undefined);
    set({ editingNode: node, editedItems: items });
  },
  updateEditedValue: (id: string, value: string) => {
    set(state => ({
      editedItems: state.editedItems.map(item => (item.id === id ? { ...item, value } : item)),
    }));
  },
  resetEditedValues: () => {
    set(state => ({ editedItems: state.editedItems.map(item => ({ ...item, value: item.original })) }));
  },
  clearEdit: () => set({ editingNode: null, editedItems: [] }),
}));

export default useNodeEdit;
