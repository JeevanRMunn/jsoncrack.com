import React, { useState } from "react";
import { useSessionStorage } from "@mantine/hooks";
import styled from "styled-components";
import { ViewMode } from "../../enums/viewMode.enum";
import { GraphView } from "./views/GraphView";
import { TreeView } from "./views/TreeView";
import NodeEditDialog from "./NodeEditDialog";
import useJson from "../../store/useJson";
import useGraph from "./views/GraphView/stores/useGraph";

const StyledLiveEditor = styled.div`
  position: relative;
  height: 100%;
  background: ${({ theme }) => theme.GRID_BG_COLOR};
  overflow: auto;
  cursor: url("/assets/cursor.svg"), auto;
  & > ul {
    margin-top: 0 !important;
    padding: 12px !important;
    font-family: monospace;
    font-size: 14px;
    font-weight: 500;
  }
  .tab-group {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 2;
  }
`;

const View = ({ onNodeSelect }: { onNodeSelect: (node: any) => void }) => {
  const [viewMode] = useSessionStorage({
    key: "viewMode",
    defaultValue: ViewMode.Graph,
  });
  if (viewMode === ViewMode.Graph) return <GraphView onNodeClick={onNodeSelect} />;
  if (viewMode === ViewMode.Tree) return <TreeView />;
  return null;
};

const LiveEditor = () => {
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const jsonText = useJson((s) => s.json);
  const setJson = useJson.getState().setJson;
  const setGraph = useGraph.getState().setGraph;

  const handleSave = (newValue: any) => {
    let obj;
    try {
      obj = JSON.parse(jsonText);
    } catch {
      alert("Invalid JSON on left side");
      return;
    }

    let nodeName = null;
    if (selectedNode?.text && Array.isArray(selectedNode.text)) {
      const nameItem = selectedNode.text.find((t: any) => t.key === "name");
      nodeName = nameItem ? nameItem.value : null;
    }

    if (!nodeName) {
      alert("Node name not found");
      return;
    }

    const parsedValue =
      typeof newValue === "string"
        ? (() => {
            try {
              return JSON.parse(newValue);
            } catch {
              return newValue;
            }
          })()
        : newValue;

    if (obj.fruits && Array.isArray(obj.fruits)) {
      const idx = obj.fruits.findIndex((f: any) => f.name === nodeName);
      if (idx !== -1) {
        obj.fruits[idx] = parsedValue;
      } else {
        alert("Could not locate node in JSON");
        return;
      }
    }

    const updatedJson = JSON.stringify(obj, null, 2);
    setJson(updatedJson);
    setGraph(updatedJson);
    setIsEditing(false);
  };

  return (
    <StyledLiveEditor onContextMenuCapture={(e) => e.preventDefault()}>
      <View
        onNodeSelect={(node) => {
          console.log("DEBUG selectedNode:", node);
          setSelectedNode(node);
        }}
      />
      {selectedNode && (
        <div style={{ position: "absolute", top: 10, right: 10, zIndex: 10 }}>
          <button
            onClick={() => setIsEditing(true)}
            style={{
              background: "#007bff",
              color: "white",
              border: "none",
              padding: "6px 12px",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            Edit
          </button>
          <button
            onClick={() => setSelectedNode(null)}
            style={{
              marginLeft: 8,
              background: "#f2f2f2",
              border: "none",
              padding: "6px 12px",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      )}
      <NodeEditDialog
        open={isEditing}
        initialValue={
          selectedNode?.text
            ? Object.fromEntries(
                selectedNode.text.map((t: any) => [t.key, t.value])
              )
            : {}
        }
        onCancel={() => setIsEditing(false)}
        onSave={handleSave}
      />
    </StyledLiveEditor>
  );
};

export default LiveEditor;

