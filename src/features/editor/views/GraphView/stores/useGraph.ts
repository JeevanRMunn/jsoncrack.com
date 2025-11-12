import type { ViewPort } from "react-zoomable-ui/dist/ViewPort";
import type { CanvasDirection } from "reaflow/dist/layout/elkLayout";
import { create } from "zustand";
import { SUPPORTED_LIMIT } from "../../../../../constants/graph";
import useJson from "../../../../../store/useJson";
import useFile from "../../../../../store/useFile";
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
  updateNode: (nodeId: string, updates: Partial<NodeData>) => void;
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
  updateNode: (nodeId, updates) => {
    const currentNodes = get().nodes;
    const selectedNode = currentNodes.find(node => node.id === nodeId);

    if (!selectedNode) return;

    const updatedNodes = currentNodes.map(node =>
      node.id === nodeId ? { ...node, ...updates } : node
    );
    set({ nodes: updatedNodes });

    // Update selectedNode if it's the one being updated
    const currentSelectedNode = get().selectedNode;
    if (currentSelectedNode?.id === nodeId) {
      set({ selectedNode: { ...currentSelectedNode, ...updates } });
    }

    // Update the JSON in the editor
    if (updates.text && selectedNode.path !== undefined) {
      console.debug("[useGraph] updateNode called", { nodeId, updates, path: selectedNode.path });
      try {
        const currentJson = useJson.getState().json;
        const jsonObj = JSON.parse(currentJson);

        // Navigate to the target object using the node's path
        let targetObj = jsonObj;
        for (const segment of selectedNode.path) {
          targetObj = targetObj[segment];
          if (targetObj === undefined) break;
        }

        // If targetObj is an object/array and we have field updates, apply them
        if (targetObj !== undefined && typeof targetObj === "object" && targetObj !== null) {
          updates.text.forEach(row => {
            if (row.key !== null && row.type !== "array" && row.type !== "object") {
              targetObj[row.key] = row.value;
            }
          });

          const updatedJson = JSON.stringify(jsonObj, null, 2);
          console.debug("[useGraph] updating JSON with", updatedJson);
          useJson.getState().setJson(updatedJson);
          // Also update the left-side editor contents to reflect the change
          useFile.getState().setContents({ contents: updatedJson, hasChanges: false, skipUpdate: true });
          console.debug("[useGraph] useJson.setJson called and useFile.setContents called");
        } else {
          // If the target is a primitive (string/number/etc) or undefined, set the value at the path
          // Find a primitive row (row.key === null) from updates.text
          const primitiveRow = updates.text.find(r => r.key === null);
          if (primitiveRow && selectedNode.path.length > 0) {
            // navigate to parent
            let parent: any = jsonObj;
            for (let i = 0; i < selectedNode.path.length - 1; i++) {
              parent = parent[selectedNode.path[i]];
              if (parent === undefined) break;
            }
            const lastSegment = selectedNode.path[selectedNode.path.length - 1];
            if (parent !== undefined) {
              parent[lastSegment] = primitiveRow.value;
              const updatedJson = JSON.stringify(jsonObj, null, 2);
              console.debug("[useGraph] updating JSON (primitive) with", updatedJson);
              useJson.getState().setJson(updatedJson);
              useFile.getState().setContents({ contents: updatedJson, hasChanges: false, skipUpdate: true });
              console.debug("[useGraph] useJson.setJson called (primitive) and useFile.setContents called");
            }
          }
        }
      } catch (error) {
        console.error("Failed to update JSON:", error);
      }
    }
  },
}));

export default useGraph;
