import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import useConfig from "../../../../../store/useConfig";
import useFile from "../../../../../store/useFile";
import { isContentImage } from "../lib/utils/calculateNodeSize";
import { updateJsonByPath } from "../lib/utils/updateJson";
import useGraph from "../stores/useGraph";
import { useNodeEdit } from "../stores/useNodeEdit";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import { parseLooseJson } from "../../../../../lib/utils/parseLooseJson";

const StyledTextNodeWrapper = styled.span<{ $isParent: boolean }>`
  display: flex;
  justify-content: ${({ $isParent }) => ($isParent ? "center" : "flex-start")};
  align-items: center;
  height: 100%;
  width: 100%;
  overflow: hidden;
  padding: 0 10px;
  position: relative;
`;

const StyledImageWrapper = styled.div`
  padding: 5px;
`;

const StyledImage = styled.img`
  border-radius: 2px;
  object-fit: contain;
  background: ${({ theme }) => theme.BACKGROUND_MODIFIER_ACCENT};
`;

const StyledEditContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  padding: 0 10px;
`;

const StyledEditInput = styled.input`
  flex: 1;
  padding: 4px 8px;
  border: 1px solid #3b82f6;
  border-radius: 4px;
  font-family: monospace;
  font-size: 12px;
  background: ${({ theme }) => theme.BACKGROUND_NODE};
  color: ${({ theme }) => theme.INTERACTIVE_NORMAL};
  outline: none;

  &:focus {
    border-color: #1e40af;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
  }
`;

const StyledButtonGroup = styled.div`
  display: flex;
  gap: 4px;
`;

const StyledButton = styled.button<{ $variant?: "save" | "cancel" }>`
  padding: 4px 8px;
  border: 1px solid ${({ $variant }) => ($variant === "save" ? "#10b981" : "#ef4444")};
  border-radius: 3px;
  background: ${({ $variant }) =>
    $variant === "save" ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)"};
  color: ${({ $variant }) => ($variant === "save" ? "#10b981" : "#ef4444")};
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: ${({ $variant }) =>
      $variant === "save" ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)"};
  }

  &:active {
    transform: scale(0.95);
  }
`;

const Node = ({ node, x, y }: CustomNodeProps) => {
  const { text, width, height } = node;
  const imagePreviewEnabled = useConfig(state => state.imagePreviewEnabled);
  const isImage = imagePreviewEnabled && isContentImage(JSON.stringify(text[0].value));
  const value = text[0].value;

  const editingNodeId = useNodeEdit(state => state.editingNodeId);
  const editingValue = useNodeEdit(state => state.editingValue);
  const editingRowIndex = useNodeEdit(state => state.editingRowIndex);
  const startEdit = useNodeEdit(state => state.startEdit);
  const setEditingValue = useNodeEdit(state => state.setEditingValue);
  const cancelEdit = useNodeEdit(state => state.cancelEdit);
  const saveEdit = useNodeEdit(state => state.saveEdit);

  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  const isEditing = editingNodeId === node.id && editingRowIndex === 0;

  // Don't allow editing of complex types (objects and arrays)
  const canEdit = text[0].type !== "object" && text[0].type !== "array";

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    startEdit(node, 0, String(value));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditingValue(e.target.value);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    const result = saveEdit();
    if (result) {
      try {
        const json = JSON.parse(contents);
        // Parse the draft into actual JS value to avoid storing stringified objects
        const parsedValue = parseLooseJson(result.value);
        const fullPath = result.node.path; // for text nodes this should already point to the value
        const updated = updateJsonByPath(json, fullPath, parsedValue);
        // Set loading to force re-layout of nodes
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

  return (
    <Styled.StyledForeignObject
      data-id={`node-${node.id}`}
      width={width}
      height={height}
      x={0}
      y={0}
    >
      {isImage ? (
        <StyledImageWrapper>
          <StyledImage src={JSON.stringify(text[0].value)} width="70" height="70" loading="lazy" />
        </StyledImageWrapper>
      ) : isEditing ? (
        <StyledEditContainer>
          <StyledEditInput
            autoFocus
            value={editingValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onClick={e => e.stopPropagation()}
            placeholder="Enter value"
          />
          <StyledButtonGroup>
            <StyledButton $variant="save" onClick={handleSave} title="Save (Enter)">
              ✓
            </StyledButton>
            <StyledButton $variant="cancel" onClick={handleCancel} title="Cancel (Escape)">
              ✕
            </StyledButton>
          </StyledButtonGroup>
        </StyledEditContainer>
      ) : (
        <StyledTextNodeWrapper
          data-x={x}
          data-y={y}
          data-key={JSON.stringify(text)}
          $isParent={false}
        >
          <Styled.StyledKey $value={value} $type={typeof text[0].value}>
            <TextRenderer>{value}</TextRenderer>
          </Styled.StyledKey>
          {canEdit && (
            <StyledButton
              $variant="save"
              onClick={handleEditClick}
              title="Edit value"
              style={{ marginLeft: "auto", padding: "2px 6px", fontSize: "10px" }}
            >
              ✎
            </StyledButton>
          )}
        </StyledTextNodeWrapper>
      )}
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
