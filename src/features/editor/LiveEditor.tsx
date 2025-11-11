import React from "react";
import { useSessionStorage } from "@mantine/hooks";
import styled from "styled-components";
import { AiOutlineEdit } from "react-icons/ai";
import { ViewMode } from "../../enums/viewMode.enum";
import { GraphView } from "./views/GraphView";
import { TreeView } from "./views/TreeView";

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

  .edit-button {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 40;
  }
`;

const View = () => {
  const [viewMode] = useSessionStorage({
    key: "viewMode",
    defaultValue: ViewMode.Graph,
  });

  if (viewMode === ViewMode.Graph) return <GraphView />;
  if (viewMode === ViewMode.Tree)
    return (
      <>
        <TreeView />
        <div className="edit-button">
          <EditButton />
        </div>
      </>
    );
  return null;
};

const EditButton = () => {
  const handleClick = () => {
    // Notify the text editor to focus
    try {
      window.dispatchEvent(new Event("jsoncrack:focus-editor"));
    } catch (e) {
      /* ignore */
    }
  };

  return (
    <button
      aria-label="Edit JSON"
      title="Edit JSON"
      onClick={handleClick}
      style={{
        background: "rgba(0,0,0,0.4)",
        color: "white",
        padding: 8,
        borderRadius: 6,
        border: "none",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      className="jsoncrack-edit-button"
    >
      <AiOutlineEdit size={16} />
    </button>
  );
};

const LiveEditor = () => {
  return (
    <StyledLiveEditor onContextMenuCapture={e => e.preventDefault()}>
      <View />
    </StyledLiveEditor>
  );
};

export default LiveEditor;
