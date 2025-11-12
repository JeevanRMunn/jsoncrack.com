import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import { coerceInputValue, updateJsonAtPath } from "../../../../../lib/utils/jsonMutator";
import useConfig from "../../../../../store/useConfig";
import useFile from "../../../../../store/useFile";
import useJson from "../../../../../store/useJson";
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

const Node = ({ node, x, y }: CustomNodeProps) => {
  const { text, width, height } = node;
  const imagePreviewEnabled = useConfig(state => state.imagePreviewEnabled);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const isImage = imagePreviewEnabled && isContentImage(JSON.stringify(text[0].value));
  const value = text[0].value;
  const originalType = typeof value as string | undefined;

  const beginEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();
    setDraft(String(value ?? ""));
    setIsEditing(true);
  };

  const cancelEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();
    setIsEditing(false);
  };

  const saveEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();
    if (!node.path) return setIsEditing(false);
    const current = useJson.getState().getJson();
    const coerced = coerceInputValue(draft, originalType);
    const updated = updateJsonAtPath(current, node.path, coerced);
    setContents({ contents: updated });
    setIsEditing(false);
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
      ) : (
        <StyledTextNodeWrapper
          data-x={x}
          data-y={y}
          data-key={JSON.stringify(text)}
          $isParent={false}
        >
          <Styled.StyledKey $value={value} $type={typeof text[0].value}>
            {isEditing ? (
              <div
                style={{ width: "100%", display: "flex", gap: 6, alignItems: "center" }}
                onClick={e => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
              >
                <Styled.StyledInlineInput
                  autoFocus
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") saveEdit(e as any);
                    if (e.key === "Escape") cancelEdit(e as any);
                  }}
                />
                <button
                  style={{
                    fontSize: 10,
                    padding: "2px 6px",
                    background: "#4CAF50",
                    color: "white",
                    border: "none",
                    borderRadius: 3,
                    cursor: "pointer",
                  }}
                  onClick={saveEdit}
                >
                  Save
                </button>
                <button
                  style={{
                    fontSize: 10,
                    padding: "2px 6px",
                    background: "#f44336",
                    color: "white",
                    border: "none",
                    borderRadius: 3,
                    cursor: "pointer",
                  }}
                  onClick={cancelEdit}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <TextRenderer>{value}</TextRenderer>
                {node.path && (
                  <Styled.StyledEditButton className="node-edit-btn" onClick={beginEdit}>
                    Edit
                  </Styled.StyledEditButton>
                )}
              </>
            )}
          </Styled.StyledKey>
        </StyledTextNodeWrapper>
      )}
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
