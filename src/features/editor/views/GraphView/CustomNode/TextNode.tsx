import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { updateJsonByPath, parseValue } from "../../../../../lib/utils/nodeUpdater";
import useConfig from "../../../../../store/useConfig";
import useJson from "../../../../../store/useJson";
import useNodeEdit from "../../../../../store/useNodeEdit";
import { isContentImage } from "../lib/utils/calculateNodeSize";
import { EditButton } from "./EditButton";
import { EditInput } from "./EditInput";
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
  position: relative;
  pointer-events: all;
`;

const StyledImageWrapper = styled.div`
  padding: 5px;
`;

const StyledImage = styled.img`
  border-radius: 2px;
  object-fit: contain;
  background: ${({ theme }) => theme.BACKGROUND_MODIFIER_ACCENT};
`;

const Node = ({ node, x, y }: CustomNodeProps) => {
  const [isHovered, setIsHovered] = React.useState(false);
  const { text, width, height } = node;
  const imagePreviewEnabled = useConfig(state => state.imagePreviewEnabled);
  const isImage = imagePreviewEnabled && isContentImage(JSON.stringify(text[0].value));
  const value = text[0].value;

  const setJson = useJson(state => state.setJson);
  const json = useJson(state => state.json);
  const editingNodeId = useNodeEdit(state => state.editingNodeId);
  const startEdit = useNodeEdit(state => state.startEdit);
  const cancelEdit = useNodeEdit(state => state.cancelEdit);
  const endEdit = useNodeEdit(state => state.endEdit);

  const isThisNodeEditing = editingNodeId === node.id;

  const handleStartEdit = () => {
    startEdit(node.id, String(value));
  };

  const handleSaveEdit = (newValue: string) => {
    const parsedValue = parseValue(newValue);
    const updatedJson = updateJsonByPath(json, node.path, parsedValue);
    setJson(updatedJson);
    endEdit();
  };

  if (isThisNodeEditing) {
    return (
      <Styled.StyledForeignObject
        data-id={`node-${node.id}`}
        width={width}
        height={height}
        x={0}
        y={0}
      >
        <StyledTextNodeWrapper $isParent={false} data-x={x} data-y={y}>
          <EditInput
            nodeId={node.id}
            initialValue={String(value)}
            onSave={handleSaveEdit}
            onCancel={cancelEdit}
          />
        </StyledTextNodeWrapper>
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
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <Styled.StyledKey $value={value} $type={typeof text[0].value}>
            <TextRenderer>{value}</TextRenderer>
          </Styled.StyledKey>
          {isHovered && <EditButton nodeId={node.id} onStartEdit={handleStartEdit} />}
        </StyledTextNodeWrapper>
      )}
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
