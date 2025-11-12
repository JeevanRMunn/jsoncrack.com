import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import useFile from "../../../../../store/useFile";
import type { NodeData } from "../../../../../types/graph";
import { updateJsonByPath } from "../lib/utils/updateJson";
import useGraph from "../stores/useGraph";
import { useNodeEdit } from "../stores/useNodeEdit";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import { parseLooseJson } from "../../../../../lib/utils/parseLooseJson";

const StyledEditInput = styled.input`
  padding: 2px 6px;
  border: 1px solid #3b82f6;
  border-radius: 3px;
  font-family: monospace;
  font-size: 12px;
  background: ${({ theme }) => theme.BACKGROUND_NODE};
  color: ${({ theme }) => theme.INTERACTIVE_NORMAL};
  outline: none;
  width: 100%;
  max-width: 200px;

  &:focus {
    border-color: #1e40af;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
  }
`;

const StyledButton = styled.button<{ $variant?: "save" | "cancel" | "edit" }>`
  padding: 2px 6px;
  margin-left: 4px;
  border: 1px solid
    ${({ $variant }) => {
      if ($variant === "save") return "#10b981";
      if ($variant === "cancel") return "#ef4444";
      return "#3b82f6";
    }};
  border-radius: 2px;
  background: ${({ $variant }) => {
    if ($variant === "save") return "rgba(16, 185, 129, 0.1)";
    if ($variant === "cancel") return "rgba(239, 68, 68, 0.1)";
    return "rgba(59, 130, 246, 0.1)";
  }};
  color: ${({ $variant }) => {
    if ($variant === "save") return "#10b981";
    if ($variant === "cancel") return "#ef4444";
    return "#3b82f6";
  }};
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: ${({ $variant }) => {
      if ($variant === "save") return "rgba(16, 185, 129, 0.2)";
      if ($variant === "cancel") return "rgba(239, 68, 68, 0.2)";
      return "rgba(59, 130, 246, 0.2)";
    }};
  }

  &:active {
    transform: scale(0.95);
  }
`;

const StyledEditRow = styled.span`
  padding: 3px 10px;
  height: ${NODE_DIMENSIONS.ROW_HEIGHT}px;
  line-height: 24px;
  display: flex;
  align-items: center;
  gap: 4px;
  border-bottom: 1px solid ${({ theme }) => theme.NODE_COLORS.DIVIDER};
  box-sizing: border-box;

  &:last-of-type {
    border-bottom: none;
  }
`;

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  node: NodeData;
};

const Row = ({ row, x, y, index, node }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;

  const editingNodeId = useNodeEdit(state => state.editingNodeId);
  const editingValue = useNodeEdit(state => state.editingValue);
  const editingRowIndex = useNodeEdit(state => state.editingRowIndex);
  const startEdit = useNodeEdit(state => state.startEdit);
  const setEditingValue = useNodeEdit(state => state.setEditingValue);
  const cancelEdit = useNodeEdit(state => state.cancelEdit);
  const saveEdit = useNodeEdit(state => state.saveEdit);

  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  const isEditing = editingNodeId === node.id && editingRowIndex === index;

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    startEdit(node, index, String(row.value));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditingValue(e.target.value);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    const result = saveEdit();
    if (result && row.key) {
      try {
        const json = JSON.parse(contents);
        // Build the full path: node.path + row.key
        const fullPath = result.node.path ? [...result.node.path, row.key] : [row.key];
        // Parse the draft into an actual JS value to avoid storing stringified objects
        const parsedValue = parseLooseJson(result.value);

        // Make a deep copy we'll mutate if necessary
        const deepCopy = JSON.parse(JSON.stringify(json));

        // Helper: resolve a path on an object
        const resolvePath = (obj: any, path: Array<string | number>) => {
          let cur = obj;
          for (let i = 0; i < path.length; i++) {
            const key = path[i];
            if (cur == null) return undefined;
            cur = cur[key as any];
          }
          return cur;
        };

        // If the node.path points to an array element (last segment is numeric),
        // update only the property on that element to avoid replacing the whole object.
        const nodePath = result.node.path;
        const endsWithIndex =
          nodePath && nodePath.length > 0 && (typeof nodePath[nodePath.length - 1] === "number" || /^\d+$/.test(String(nodePath[nodePath.length - 1])));

        if (endsWithIndex && nodePath) {
          const parent = resolvePath(deepCopy, nodePath);
          if (parent && typeof parent === "object") {
            // Update only the specific property on the array element
            parent[row.key] = parsedValue;
            useGraph.getState().setLoading(true);
            setContents({ contents: JSON.stringify(deepCopy, null, 2) });
            return;
          }
        }

        // Fallback: update via utility (handles normal object property updates)
        const updated = updateJsonByPath(json, fullPath as any, parsedValue);
        useGraph.getState().setLoading(true);
        setContents({ contents: JSON.stringify(updated, null, 2) });
      } catch (error) {
        console.error("Failed to update JSON:", error);
        cancelEdit();
      }
    }
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    cancelEdit();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave(e as any);
    } else if (e.key === "Escape") {
      handleCancel(e as any);
    }
  };

  // Don't allow editing of complex types
  const canEdit = row.type !== "object" && row.type !== "array";

  if (isEditing && canEdit) {
    return (
      <StyledEditRow data-key={`${row.key}: ${row.value}`} data-x={x} data-y={y + rowPosition}>
        <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
        <StyledEditInput
          autoFocus
          value={editingValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onClick={e => e.stopPropagation()}
          placeholder="Enter value"
        />
        <StyledButton $variant="save" onClick={handleSave} title="Save (Enter)">
          ✓
        </StyledButton>
        <StyledButton $variant="cancel" onClick={handleCancel} title="Cancel (Escape)">
          ✕
        </StyledButton>
      </StyledEditRow>
    );
  }

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
      style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
    >
      <div style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
        <TextRenderer>{getRowText()}</TextRenderer>
      </div>
      {canEdit && (
        <StyledButton
          $variant="edit"
          onClick={handleEditClick}
          title="Edit value"
          style={{ marginLeft: "4px", flexShrink: 0 }}
        >
          ✎
        </StyledButton>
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
