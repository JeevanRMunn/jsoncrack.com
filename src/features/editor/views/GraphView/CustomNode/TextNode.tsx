import React from "react";
import styled from "styled-components";
import { Button, Group, TextInput, Textarea } from "@mantine/core";
import type { CustomNodeProps } from ".";
import useConfig from "../../../../../store/useConfig";
import useJson from "../../../../../store/useJson";
import useFile from "../../../../../store/useFile";
import { isContentImage } from "../lib/utils/calculateNodeSize";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";

const StyledTextNodeWrapper = styled.span<{ $isParent: boolean }>`
  display: flex;
  justify-content: ${({ $isParent }) => ($isParent ? "center" : "flex-start")};
  align-items: center;
  height: 100%;
  width: 100%;
  overflow: hidden;
  padding: 0 10px;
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
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  background: ${({ theme }) => theme.BACKGROUND_SECONDARY};
  border-radius: 4px;
  z-index: 1000;
`;

const Node = ({ node, x, y }: CustomNodeProps) => {
  const { text, width, height } = node;
  const imagePreviewEnabled = useConfig(state => state.imagePreviewEnabled);
  const isImage = imagePreviewEnabled && isContentImage(JSON.stringify(text[0].value));
  const value = text[0].value;
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState(String(value ?? ""));
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);

  const handleEdit = React.useCallback(() => {
    setIsEditing(true);
    setEditValue(String(value ?? ""));
  }, [value]);

  const handleSave = React.useCallback(() => {
    try {
      const currentJson = JSON.parse(getJson());
      const path = node.path || [];
      
      // Navigate to the parent object and update the value
      let current = currentJson;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }
      
      if (path.length > 0) {
        const lastKey = path[path.length - 1];
        // Try to parse as JSON first, otherwise treat as string
        try {
          current[lastKey] = JSON.parse(editValue);
        } catch {
          current[lastKey] = editValue;
        }
      }

      const updatedJson = JSON.stringify(currentJson, null, 2);
      setJson(updatedJson);
      setContents({ contents: updatedJson });
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving value:", error);
    }
  }, [editValue, getJson, setJson, setContents, node.path]);

  const handleCancel = React.useCallback(() => {
    setIsEditing(false);
    setEditValue(String(value ?? ""));
  }, [value]);

  if (isEditing) {
    return (
      <Styled.StyledForeignObject
        data-id={`node-${node.id}`}
        width={Math.max(width, 250)}
        height={Math.max(height, 120)}
        x={0}
        y={0}
      >
        <StyledEditContainer onClick={e => e.stopPropagation()}>
          {String(editValue).length > 50 ? (
            <Textarea
              value={editValue}
              onChange={e => setEditValue(e.currentTarget.value)}
              placeholder="Enter value"
              size="xs"
              autoFocus
              styles={{ input: { fontSize: "12px" } }}
            />
          ) : (
            <TextInput
              value={editValue}
              onChange={e => setEditValue(e.currentTarget.value)}
              placeholder="Enter value"
              size="xs"
              autoFocus
              styles={{ input: { fontSize: "12px" } }}
            />
          )}
          <Group gap={4} grow>
            <Button size="xs" onClick={handleSave} color="green">
              Save
            </Button>
            <Button size="xs" onClick={handleCancel} variant="default">
              Cancel
            </Button>
          </Group>
        </StyledEditContainer>
      </Styled.StyledForeignObject>
    );
  }

  return (
    <Styled.StyledForeignObject
      data-id={`node-${node.id}`}
      width={width}
      height={height}
      x={0}
      y={0}
      style={{ cursor: "pointer" }}
      onContextMenu={e => {
        e.preventDefault();
        e.stopPropagation();
        handleEdit();
      }}
      title="Right-click to edit"
    >
      {isImage ? (
        <StyledImageWrapper>
          <StyledImage src={JSON.stringify(text[0].value)} width="70" height="70" loading="lazy" />
        </StyledImageWrapper>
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
          <Button
            size="xs"
            variant="subtle"
            compact
            onClick={e => {
              e.stopPropagation();
              handleEdit();
            }}
            style={{ marginLeft: "4px", opacity: 0.6 }}
          >
            ✎
          </Button>
        </StyledTextNodeWrapper>
      )}
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
