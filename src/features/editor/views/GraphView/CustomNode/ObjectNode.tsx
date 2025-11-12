import React from "react";
import styled from "styled-components";
import { Button, TextInput } from "@mantine/core";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import useJson from "../../../../../store/useJson";
import useFile from "../../../../../store/useFile";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  nodePath?: NodeData["path"];
  nodeId: string;
};

const StyledEditRow = styled.div`
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 3px 10px;
  height: ${NODE_DIMENSIONS.ROW_HEIGHT}px;
  line-height: 24px;
  background: ${({ theme }) => theme.BACKGROUND_MODIFIER_ACCENT};
  border-bottom: 1px solid ${({ theme }) => theme.NODE_COLORS.DIVIDER};
  box-sizing: border-box;
`;

const Row = ({ row, x, y, index, nodePath, nodeId }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState(String(row.value ?? ""));
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  const handleSave = React.useCallback(() => {
    try {
      const currentJson = JSON.parse(getJson());
      let current = currentJson;
      const fullPath = [...(nodePath || []), row.key];

      // Navigate to parent
      for (let i = 0; i < fullPath.length - 1; i++) {
        current = current[fullPath[i]];
      }

      // Update value
      try {
        current[fullPath[fullPath.length - 1]] = JSON.parse(editValue);
      } catch {
        current[fullPath[fullPath.length - 1]] = editValue;
      }

      const updatedJson = JSON.stringify(currentJson, null, 2);
      setJson(updatedJson);
      setContents({ contents: updatedJson });
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving value:", error);
    }
  }, [editValue, getJson, setJson, setContents, nodePath, row.key]);

  const handleCancel = () => {
    setIsEditing(false);
    setEditValue(String(row.value ?? ""));
  };

  if (isEditing) {
    return (
      <StyledEditRow onClick={e => e.stopPropagation()}>
        <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
        <TextInput
          value={editValue}
          onChange={e => setEditValue(e.currentTarget.value)}
          placeholder="Enter value"
          size="xs"
          autoFocus
          style={{ flex: 1 }}
          styles={{ input: { fontSize: "12px", height: "20px" } }}
        />
        <Button size="xs" onClick={handleSave} color="green" compact>
          ✓
        </Button>
        <Button size="xs" onClick={handleCancel} variant="default" compact>
          ✕
        </Button>
      </StyledEditRow>
    );
  }

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
      style={{ cursor: "pointer" }}
      onContextMenu={e => {
        if (row.type !== "object" && row.type !== "array") {
          e.preventDefault();
          e.stopPropagation();
          setIsEditing(true);
        }
      }}
      title={row.type !== "object" && row.type !== "array" ? "Right-click to edit" : ""}
    >
      <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
      <TextRenderer>{getRowText()}</TextRenderer>
      {row.type !== "object" && row.type !== "array" && (
        <Button
          size="xs"
          variant="subtle"
          compact
          onClick={e => {
            e.stopPropagation();
            setIsEditing(true);
          }}
          style={{ marginLeft: "4px", opacity: 0.6, fontSize: "10px" }}
        >
          ✎
        </Button>
      )}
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
      <Row 
        key={`${node.id}-${index}`} 
        row={row} 
        x={x} 
        y={y} 
        index={index}
        nodePath={node.path}
        nodeId={node.id}
      />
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
