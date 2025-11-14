import type { ViewPort } from "react-zoomable-ui/dist/ViewPort";
import type { CanvasDirection } from "reaflow/dist/layout/elkLayout";
import { create } from "zustand";
import { SUPPORTED_LIMIT } from "../../../../../constants/graph";
import useJson from "../../../../../store/useJson";
import type { EdgeData, NodeData, NodeRow } from "../../../../../types/graph";
import { parser } from "../lib/jsonParser";

// Allowed primitive types that a node can hold after editing
//type EditableNodeType = "string" | "number" | "null";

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
  updateNode: (id: string, newValue: Record<string, any>) => void;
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

  // -----------------------------
  //        UPDATE NODE DATA
  // -----------------------------
  updateNode: (id, newData) => {
    const nodes = get().nodes.map(node => {
      if (node.id !== id) return node;

      const newRows: NodeRow[] = Object.entries(newData)
        .filter(
          ([, value]) => typeof value === "string" || typeof value === "number" || value === null
        )
        .map(([key, value]) => ({
          key,
          value,
          type: typeof value === "number" ? "number" : "string",
        }));

      return { ...node, text: newRows };
    });

    set({ nodes });

    if (get().selectedNode?.id === id) {
      set({ selectedNode: nodes.find(n => n.id === id) || null });
    }
  },

  getGraphJson: () => {
    const obj: Record<string, any> = {};
    get().nodes.forEach(node => {
      node.text.forEach(row => {
        if (row.key && (row.type === "string" || row.type === "number")) {
          obj[row.key] = row.value;
        }
      });
    });
    return JSON.stringify(obj, null, 2);
  },
}));

export default useGraph;
