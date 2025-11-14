import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import useNodeEdit from "../../../../../store/useNodeEdit";
import { useModal } from "../../../../../store/useModal";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  node: NodeData;
};

const StyledRowWrapper = styled.span`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  gap: 8px;

  .edit-button {
    opacity: 0;
    transition: opacity 0.2s;
  }

  &:hover .edit-button {
    opacity: 1;
  }
`;

const EditButton = styled.button`
  background: transparent;
  border: none;
  color: ${({ theme }) => theme.INTERACTIVE_NORMAL};
  cursor: pointer;
  font-size: 12px;
  padding: 2px 6px;
  pointer-events: all;
  flex-shrink: 0;

  &:hover {
    color: ${({ theme }) => theme.TEXT_POSITIVE};
  }
`;

const Row = ({ row, x, y, index, node }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;

  const startEditNode = useNodeEdit(state => state.startEditNode);
  const setVisible = useModal(state => state.setVisible);

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    startEditNode(node);
    setVisible("EditNodeModal", true);
  };

  const canEdit = row.type !== "object" && row.type !== "array";

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
      onClick={e => e.stopPropagation()}
    >
      <StyledRowWrapper>
        <span>
          <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
          <TextRenderer>{getRowText()}</TextRenderer>
        </span>
        {canEdit && (
          <EditButton className="edit-button" onClick={handleEditClick} aria-label="Edit value" title="Edit value">
            ✎
          </EditButton>
        )}
      </StyledRowWrapper>
    </Styled.StyledRow>
  );
};

const Node = ({ node, x, y }: CustomNodeProps) => (
  <Styled.StyledForeignObject
    data-id={`node-${node.id}`}
    width={node.width}
    height={node.height}
    x={0}
    y={0}
    $isObject
  >
    {node.text.map((row, index) => (
      <Row key={`${node.id}-${index}`} row={row} x={x} y={y} index={index} node={node} />
    ))}
  </Styled.StyledForeignObject>
);

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return (
    JSON.stringify(prev.node.text) === JSON.stringify(next.node.text) &&
    prev.node.width === next.node.width
  );
}

export const ObjectNode = React.memo(Node, propsAreEqual);
