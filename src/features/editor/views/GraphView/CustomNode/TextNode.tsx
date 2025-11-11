import React, { useState, useRef, useEffect } from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import useConfig from "../../../../../store/useConfig";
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
  pointer-events: all; /* enable interactions inside foreignObject */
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
  const type = text[0].type;
  const path = node.path;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string>(() => (value === null ? "null" : String(value)));
  const jsonStr = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  useEffect(() => {
    setDraft(value === null ? "null" : String(value));
  }, [value]);

  const setAtPath = (obj: any, path?: Array<string | number>, newValue?: any) => {
    if (!path || path.length === 0) return newValue;
    let cur = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i];
      if (typeof cur[seg] === "undefined") cur[seg] = {};
      cur = cur[seg];
    }
    const last = path[path.length - 1];
    cur[last as any] = newValue;
    return obj;
  };

  const onSave = () => {
    try {
      const parsed = JSON.parse(jsonStr);
      let newValue: any = draft;
      if (type === "number") newValue = Number(draft);
      else if (type === "boolean") newValue = draft === "true";
      else if (type === "null") newValue = null;
      // leave as string for strings and others

      setAtPath(parsed, path, newValue);
      setJson(JSON.stringify(parsed, null, 2));
      setIsEditing(false);
    } catch (err) {
      // swallow parse errors for now
      console.warn("Failed to save node edit", err);
    }
  };

  const onCancel = () => {
    setDraft(value === null ? "null" : String(value));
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
          {!isEditing ? (
            <>
              <Styled.StyledKey $value={value} $type={typeof text[0].value}>
                <TextRenderer>{value}</TextRenderer>
              </Styled.StyledKey>
              <div style={{ marginLeft: 6 }}>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setIsEditing(true);
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  aria-label="Edit node"
                  title="Edit"
                >
                  ✎
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={e => e.stopPropagation()}>
              <input
                ref={inputRef}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                style={{ fontFamily: "monospace", fontSize: 12 }}
                onClick={e => e.stopPropagation()}
              />
              <button onClick={e => { e.stopPropagation(); onSave(); }} title="Save">Save</button>
              <button onClick={e => { e.stopPropagation(); onCancel(); }} title="Cancel">Cancel</button>
            </div>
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
