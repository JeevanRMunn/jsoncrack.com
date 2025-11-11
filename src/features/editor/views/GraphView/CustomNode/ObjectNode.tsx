import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { useModal } from "../../../../../store/useModal";
import useGraph from "../stores/useGraph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  nodeId: string;
};

const EditButton = styled.button`
  opacity: 0;
  transition: opacity 0.2s ease-in-out;
  background: #3B82F6;
  border: none;
  color: white;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  cursor: pointer;
  pointer-events: all;
  margin-left: auto;

  &:hover {
    background: #2563EB;
  }
`;

const RowContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;

  &:hover ${EditButton} {
    opacity: 1;
  }
`;

const Row = ({ row, x, y, index, nodeId }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setVisible = useModal(state => state.setVisible);

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Get the full node data to set selected node
    const nodeElement = document.querySelector(`[data-id="node-${nodeId}"]`)?.closest("g");
    if (nodeElement) {
      // We'll rely on the node being already selected
      setVisible("EditNodeModal", true);
    }
  };

  return (
    <RowContainer>
      <Styled.StyledRow
        $value={row.value}
        data-key={`${row.key}: ${row.value}`}
        data-x={x}
        data-y={y + rowPosition}
        style={{ margin: 0, padding: "3px 10px", flex: 1 }}
      >
        <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
        <TextRenderer>{getRowText()}</TextRenderer>
      </Styled.StyledRow>
      {row.type !== "object" && row.type !== "array" && (
        <EditButton
          className="edit-button"
          onClick={handleEditClick}
          title="Edit value"
          style={{ margin: "0 3px 0 0" }}
        >
          Edit
        </EditButton>
      )}
    </RowContainer>
  );
};

const Node = ({ node, x, y }: CustomNodeProps) => {
  const setSelectedNode = useGraph(state => state.setSelectedNode);

  React.useEffect(() => {
    // Make sure the node is selected when we render
    setSelectedNode(node);
  }, [node, setSelectedNode]);

  return (
    <Styled.StyledForeignObject
      data-id={`node-${node.id}`}
      width={node.width}
      height={node.height}
      x={0}
      y={0}
      $isObject
    >
      {node.text.map((row, index) => (
        <Row key={`${node.id}-${index}`} row={row} x={x} y={y} index={index} nodeId={node.id} />
      ))}
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return (
    JSON.stringify(prev.node.text) === JSON.stringify(next.node.text) &&
    prev.node.width === next.node.width
  );
}

export const ObjectNode = React.memo(Node, propsAreEqual);
