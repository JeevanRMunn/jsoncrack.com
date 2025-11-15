import React from "react";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import useGraph from "../stores/useGraph";
import { Button, Group } from "@mantine/core";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  nodeId: string;
  isEditing: boolean;
  editingValue: string | null;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onChange: (val: string) => void;
};

const Row = ({
  row, x, y, index, nodeId,
  isEditing, editingValue,
  onEdit, onCancel, onSave, onChange,
}: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
    >
      <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
      {isEditing ? (
        <Group gap="xs">
          <input
            value={editingValue ?? ""}
            onChange={e => onChange(e.target.value)}
            style={{ minWidth: 80 }}
          />
          <Button size="xs" onClick={onSave}>Save</Button>
          <Button size="xs" variant="light" onClick={onCancel}>Cancel</Button>
        </Group>
      ) : (
        <>
          <TextRenderer>{getRowText()}</TextRenderer>
          {(row.type !== "object" && row.type !== "array") && (
            <Button size="xs" ml={8} onClick={onEdit}>Edit</Button>
          )}
        </>
      )}
    </Styled.StyledRow>
  );
};

const Node = ({ node, x, y }: CustomNodeProps) => {
  const {
    editingNodeId,
    editingRowIndex,
    editingValue,
    startEditingNode,
    cancelEditingNode,
    setEditingValue,
    saveEditingNodeValue,
  } = useGraph();

  return (
    <Styled.StyledForeignObject
      data-id={`node-${node.id}`}
      width={node.width}
      height={node.height}
      x={0}
      y={0}
      $isObject
    >
      {node.text.map((row, index) => {
        const isEditing = editingNodeId === node.id && editingRowIndex === index;
        return (
          <Row
            key={`${node.id}-${index}`}
            row={row}
            x={x}
            y={y}
            index={index}
            nodeId={node.id}
            isEditing={isEditing}
            editingValue={isEditing ? editingValue : null}
            onEdit={() => startEditingNode(node.id, index, String(row.value ?? ""))}
            onCancel={cancelEditingNode}
            onSave={saveEditingNodeValue}
            onChange={setEditingValue}
          />
        );
      })}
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
