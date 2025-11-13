import React from "react";
import styled from "styled-components";
import type { CustomNodeProps } from ".";
import useConfig from "../../../../../store/useConfig";
import { isContentImage } from "../lib/utils/calculateNodeSize";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import useJson from "../../../../../store/useJson";

/**
 * Return a new copy of `root` with the value at `path` replaced by `newValue`.
 * Does not mutate the original object. Works for objects and arrays.
 */
function setValueAtPath(root: any, path: Array<string | number> | undefined, newValue: any) {
  if (!path || path.length === 0) return newValue;

  const clone = Array.isArray(root) ? [...root] : root && typeof root === "object" ? { ...root } : {};
  let cur: any = clone;

  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    const nextKey = path[i + 1];
    const existing = cur[key as any];

    let nextBranch;
    if (existing !== undefined && existing !== null) {
      nextBranch = Array.isArray(existing) ? [...existing] : { ...existing };
    } else {
      nextBranch = typeof nextKey === "number" ? [] : {};
    }

    cur[key as any] = nextBranch;
    cur = nextBranch;
  }

  const last = path[path.length - 1];
  cur[last as any] = newValue;
  return clone;
}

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

  // Local edit state
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>(String(value ?? ""));

  React.useEffect(() => {
    setEditValue(String(node.text?.[0]?.value ?? ""));
  }, [node.text]);

  function parsePossibleNumber(val: string) {
    if (val === "null") return null;
    const n = Number(val);
    return isFinite(n) && String(n) === val ? n : val;
  }

  const startEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue(String(node.text?.[0]?.value ?? ""));
    setIsEditing(true);
  };

  const onCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue(String(node.text?.[0]?.value ?? ""));
    setIsEditing(false);
  };

  // global save
  const setJson = useJson(state => state.setJson);
  const saveToGlobalJson = (e: React.MouseEvent, newValue: any) => {
    e.stopPropagation();
    try {
      const jsonStr = useJson.getState().getJson();
      const parsed = jsonStr ? JSON.parse(jsonStr) : null;
      const updated = setValueAtPath(parsed, node.path, newValue);
      setJson(JSON.stringify(updated));
      setIsEditing(false);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to save to global JSON", err);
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
      <div style={{ position: "relative", width: "100%", height: "100%", pointerEvents: "all" }} data-x={x} data-y={y}>
        {!isEditing ? (
          <>
            {isImage ? (
              <StyledImageWrapper>
                <StyledImage src={JSON.stringify(text[0].value)} width="70" height="70" loading="lazy" />
              </StyledImageWrapper>
            ) : (
              <StyledTextNodeWrapper data-x={x} data-y={y} data-key={JSON.stringify(text)} $isParent={false}>
                <Styled.StyledKey $value={value} $type={typeof text[0].value}>
                  <TextRenderer>{value}</TextRenderer>
                </Styled.StyledKey>
              </StyledTextNodeWrapper>
            )}

            <div style={{ position: "absolute", top: 4, right: 4, pointerEvents: "all" }}>
              <button style={{ pointerEvents: "all" }} onClick={startEdit} aria-label={`Edit node ${node.id}`}>
                Edit
              </button>
            </div>
          </>
        ) : (
          <div onClick={e => e.stopPropagation()} style={{ position: "absolute", top: 6, left: 6, right: 6, bottom: 6, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "all" }}>
            <input value={editValue} onChange={ev => setEditValue(ev.target.value)} style={{ width: "100%", boxSizing: "border-box", pointerEvents: "all" }} onClick={e => e.stopPropagation()} />
            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
              <button onClick={e => saveToGlobalJson(e, parsePossibleNumber(editValue))} style={{ pointerEvents: "all" }} aria-label="Save node edit">Save</button>
              <button onClick={onCancel} style={{ pointerEvents: "all" }} aria-label="Cancel node edit">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return prev.node.text === next.node.text && prev.node.width === next.node.width;
}

export const TextNode = React.memo(Node, propsAreEqual);
