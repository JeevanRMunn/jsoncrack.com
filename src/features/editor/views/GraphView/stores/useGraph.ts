import type { ViewPort } from "react-zoomable-ui/dist/ViewPort";
import type { CanvasDirection } from "reaflow/dist/layout/elkLayout";
import { create } from "zustand";
import { SUPPORTED_LIMIT } from "../../../../../constants/graph";
import useJson from "../../../../../store/useJson";
import type { EdgeData, NodeData } from "../../../../../types/graph";
import { parser } from "../lib/jsonParser";

export interface Graph {
  viewPort: ViewPort | null;
  direction: CanvasDirection;
  loading: boolean;
  fullscreen: boolean;
  nodes: NodeData[];
  edges: EdgeData[];
  selectedNode: NodeData | null;
  path: string;
  aboveSupportedLimit: boolean;
  editingNodeId: string | null;
  editingRowIndex: number | null;
  editingValue: string | null;
}

const initialStates: Graph = {
  viewPort: null,
  direction: "RIGHT",
  loading: true,
  fullscreen: false,
  nodes: [],
  edges: [],
  selectedNode: null,
  path: "",
  aboveSupportedLimit: false,
  editingNodeId: null,
  editingRowIndex: null,
  editingValue: null,
};

interface GraphActions {
  setGraph: (json?: string, options?: Partial<Graph>[]) => void;
  setLoading: (loading: boolean) => void;
  setDirection: (direction: CanvasDirection) => void;
  setViewPort: (ref: ViewPort) => void;
  setSelectedNode: (nodeData: NodeData) => void;
  focusFirstNode: () => void;
  toggleFullscreen: (value: boolean) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  centerView: () => void;
  clearGraph: () => void;
  setZoomFactor: (zoomFactor: number) => void;
  startEditingNode: (nodeId: string, rowIndex: number, value: string) => void;
  cancelEditingNode: () => void;
  setEditingValue: (value: string) => void;
  saveEditingNodeValue: () => void;
}
type JsonPath = (string | number)[];

function safeParseJson(text: string): any | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function setValueAtPath(target: any, path: JsonPath, newValue: any): any {
  if (path.length === 0) return newValue;

  const [head, ...rest] = path;
  const key = typeof head === "number" ? head : String(head);

  // Arrays
  if (Array.isArray(target)) {
    const index = typeof head === "number" ? head : Number(head);
    const clone = [...target];
    const currentChild = clone[index];
    if (rest.length === 0) {
      clone[index] = newValue;
    } else {
      clone[index] = setValueAtPath(currentChild, rest, newValue);
    }
    return clone;
  }

  // Objects
  const base: any =
    target !== null && typeof target === "object"
      ? { ...target }
      : {};

  if (rest.length === 0) {
    base[key] = newValue;
  } else {
    base[key] = setValueAtPath(base[key], rest, newValue);
  }

  return base;
}


const useGraph = create<Graph & GraphActions>((set, get) => ({
  ...initialStates,
  clearGraph: () => set({ nodes: [], edges: [], loading: false }),
  setSelectedNode: nodeData => set({ selectedNode: nodeData }),
  setGraph: (data, options) => {
    const { nodes, edges } = parser(data ?? useJson.getState().json);

    if (nodes.length > SUPPORTED_LIMIT) {
      return set({
        aboveSupportedLimit: true,
        ...options,
        loading: false,
      });
    }

    set({
      nodes,
      edges,
      aboveSupportedLimit: false,
      ...options,
    });
  },
  setDirection: (direction = "RIGHT") => {
    set({ direction });
    setTimeout(() => get().centerView(), 200);
  },
  setLoading: loading => set({ loading }),
  focusFirstNode: () => {
    const rootNode = document.querySelector("g[id$='node-1']");
    get().viewPort?.camera?.centerFitElementIntoView(rootNode as HTMLElement, {
      elementExtraMarginForZoom: 100,
    });
  },
  setZoomFactor: zoomFactor => {
    const viewPort = get().viewPort;
    viewPort?.camera?.recenter(viewPort.centerX, viewPort.centerY, zoomFactor);
  },
  zoomIn: () => {
    const viewPort = get().viewPort;
    viewPort?.camera?.recenter(viewPort.centerX, viewPort.centerY, viewPort.zoomFactor + 0.1);
  },
  zoomOut: () => {
    const viewPort = get().viewPort;
    viewPort?.camera?.recenter(viewPort.centerX, viewPort.centerY, viewPort.zoomFactor - 0.1);
  },
  centerView: () => {
    const viewPort = get().viewPort;
    viewPort?.updateContainerSize();

    const canvas = document.querySelector(".jsoncrack-canvas") as HTMLElement | null;
    if (canvas) {
      viewPort?.camera?.centerFitElementIntoView(canvas);
    }
  },
  toggleFullscreen: fullscreen => set({ fullscreen }),
  setViewPort: viewPort => set({ viewPort }),
  editingNodeId: null,
  editingRowIndex: null,
  editingValue: null,

  startEditingNode: (nodeId, rowIndex, value) => set({
    editingNodeId: nodeId,
    editingRowIndex: rowIndex,
    editingValue: value,
  }),
  cancelEditingNode: () => set({
    editingNodeId: null,
    editingRowIndex: null,
    editingValue: null,
  }),
  setEditingValue: value => set({ editingValue: value }),
  saveEditingNodeValue: () => {
  const { editingNodeId, editingRowIndex, editingValue, nodes, selectedNode } = get();
  if (!editingNodeId || editingValue == null) return;

  const jsonStr = useJson.getState().json;
  const root = safeParseJson(jsonStr);
  if (root == null) {
    set({ editingNodeId: null, editingRowIndex: null, editingValue: null });
    return;
  }

  let updatedRoot = root;

  // 1) Modal editing (editing the whole node JSON)
  if (editingRowIndex == null && selectedNode?.path) {
    // Here editingValue is the JSON text shown in the modal for that node.
    const parsedNodeValue = safeParseJson(editingValue);
    if (parsedNodeValue == null) {
      // invalid JSON, abort and reset editing state
      set({ editingNodeId: null, editingRowIndex: null, editingValue: null });
      return;
    }

    updatedRoot = setValueAtPath(
      root,
      selectedNode.path as JsonPath,
      parsedNodeValue
    );
  }

  // 2) Row editing (single property in node details)
  if (editingRowIndex != null) {
    const node = nodes.find(n => n.id === editingNodeId);
    if (!node || !node.path) {
      set({ editingNodeId: null, editingRowIndex: null, editingValue: null });
      return;
    }

    const row = node.text[editingRowIndex];
    if (!row) {
      set({ editingNodeId: null, editingRowIndex: null, editingValue: null });
      return;
    }

    // Try to preserve numbers/booleans/null by parsing simple literals
    let value: any = editingValue;
    const trimmed = editingValue.trim();
    const looksLikeLiteral =
      trimmed === "true" ||
      trimmed === "false" ||
      trimmed === "null" ||
      /^-?\d+(\.\d+)?$/.test(trimmed);

    if (looksLikeLiteral) {
      try {
        value = JSON.parse(trimmed);
      } catch {
        value = editingValue;
      }
    }

    const fullPath: JsonPath = [...(node.path as JsonPath), row.key];
    updatedRoot = setValueAtPath(root, fullPath, value);
  }

  const updatedJsonStr = JSON.stringify(updatedRoot, null, 2);

  // This will also update the left editor (via your setJson/useFile wiring)
  useJson.getState().setJson(updatedJsonStr);

  // Optionally re-parse to refresh nodes/edges + selectedNode
  const { nodes: updatedNodes, edges: updatedEdges } = parser(updatedJsonStr);
  set({
    nodes: updatedNodes,
    edges: updatedEdges,
    selectedNode: updatedNodes.find(n => n.id === editingNodeId) ?? null,
    editingNodeId: null,
    editingRowIndex: null,
    editingValue: null,
  });
},
}));


export default useGraph;

