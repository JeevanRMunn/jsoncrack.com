import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { AiOutlineEdit } from "react-icons/ai";
import useConfig from "../../../../../store/useConfig";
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

const Node = ({ node, x, y, isSelected }: CustomNodeProps) => {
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
  <div style={{ position: "relative", width: "100%", height: "100%", pointerEvents: "none" }}>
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
          </StyledTextNodeWrapper>
        )}

        {isSelected ? (
          <div style={{ position: "absolute", top: 6, right: 6, zIndex: 10, pointerEvents: "auto" }}>
            <button
              aria-label="Edit node JSON"
              title="Edit node JSON"
              onClick={e => {
                e.stopPropagation();
                window.dispatchEvent(new Event("jsoncrack:focus-editor"));
              }}
              style={{
                background: "rgba(0,0,0,0.5)",
                color: "white",
                padding: 6,
                borderRadius: 4,
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AiOutlineEdit size={14} />
            </button>
          </div>
        ) : null}
      </div>
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return (
    prev.node.text === next.node.text &&
    prev.node.width === next.node.width &&
    prev.isSelected === next.isSelected
  );
}

export const TextNode = React.memo(Node, propsAreEqual);
