import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import useConfig from "../../../../../store/useConfig";
import { isContentImage } from "../lib/utils/calculateNodeSize";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import { useCallback } from "react";
import useGraph from "../stores/useGraph";
import { useModal } from "../../../../../store/useModal";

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

const Node = ({ node, x, y }: CustomNodeProps) => {
  const { text, width, height } = node;
  const imagePreviewEnabled = useConfig(state => state.imagePreviewEnabled);
  const isImage = imagePreviewEnabled && isContentImage(JSON.stringify(text[0].value));
  const value = text[0].value;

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
        <TextNodeInner node={node} value={value as any} path={node.path} />
      )}
    </Styled.StyledForeignObject>
  );
};

const TextNodeInner = ({ node, value, path }: { node: any; value: any; path?: any }) => {
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setVisible = useModal(state => state.setVisible);

  const openNodeModal = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (setSelectedNode) setSelectedNode(node);
    setVisible("NodeModal", true);
  }, [node, setSelectedNode, setVisible]);

  return (
    <StyledTextNodeWrapper
      data-x={node.x}
      data-y={node.y}
      data-key={JSON.stringify(node.text)}
      $isParent={false}
    >
      <Styled.StyledKey $value={value} $type={typeof value}>
        <TextRenderer>{value}</TextRenderer>
      </Styled.StyledKey>
      <Styled.StyledEditControls>
        <Styled.StyledEditButton
          onMouseDown={e => e.stopPropagation()}
          onClick={openNodeModal}
          title="Edit box"
          aria-label="Edit box"
        >
          Edit Box
        </Styled.StyledEditButton>
      </Styled.StyledEditControls>
    </StyledTextNodeWrapper>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
