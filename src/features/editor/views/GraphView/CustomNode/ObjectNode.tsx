import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import { updateJsonByPath, parseValue } from "../../../../../lib/utils/nodeUpdater";
import useJson from "../../../../../store/useJson";
import useNodeEdit from "../../../../../store/useNodeEdit";
import type { NodeData } from "../../../../../types/graph";
import { EditButton } from "./EditButton";
import { EditInput } from "./EditInput";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  nodeId: string;
  nodePath?: any;
};

const StyledRowWrapper = styled.div`
  position: relative;
  display: block;

  &:hover button {
    opacity: 1;
  }
`;

const Row = ({ row, x, y, index, nodeId, nodePath }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;
  const [isRowHovered, setIsRowHovered] = React.useState(false);
  const setJson = useJson(state => state.setJson);
  const json = useJson(state => state.json);
  const editingNodeId = useNodeEdit(state => state.editingNodeId);
  const startEdit = useNodeEdit(state => state.startEdit);
  const cancelEdit = useNodeEdit(state => state.cancelEdit);
  const endEdit = useNodeEdit(state => state.endEdit);

  const isThisRowEditing = editingNodeId === `${nodeId}-${index}`;

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return String(row.value);
  };

  const handleStartEdit = () => {
    const currentValue = getRowText();
    startEdit(`${nodeId}-${index}`, currentValue);
  };

  const handleSaveEdit = (newValue: string) => {
    // Update JSON with new value
    const parsedValue = parseValue(newValue);
    const fullPath = Array.isArray(nodePath) ? [...nodePath, row.key] : [row.key];
    const updatedJson = updateJsonByPath(json, fullPath, parsedValue);
    setJson(updatedJson);
    endEdit();
  };

  if (isThisRowEditing && row.type !== "object" && row.type !== "array") {
    return (
      <StyledRowWrapper data-x={x} data-y={y + rowPosition}>
        <EditInput
          nodeId={`${nodeId}-${index}`}
          initialValue={String(row.value)}
          onSave={handleSaveEdit}
          onCancel={cancelEdit}
        />
      </StyledRowWrapper>
    );
  }

  return (
    <StyledRowWrapper
      onMouseEnter={() => setIsRowHovered(true)}
      onMouseLeave={() => setIsRowHovered(false)}
      data-x={x}
      data-y={y + rowPosition}
    >
      <Styled.StyledRow $value={row.value} data-key={`${row.key}: ${row.value}`}>
        <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
        <TextRenderer>{getRowText()}</TextRenderer>
        {isRowHovered && row.type !== "object" && row.type !== "array" && (
          <EditButton nodeId={`${nodeId}-${index}`} onStartEdit={handleStartEdit} />
        )}
      </Styled.StyledRow>
    </StyledRowWrapper>
  );
};

const Node = ({ node, x, y }: CustomNodeProps) => {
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
        <Row
          key={`${node.id}-${index}`}
          row={row}
          x={x}
          y={y}
          index={index}
          nodeId={node.id}
          nodePath={node.path}
        />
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
