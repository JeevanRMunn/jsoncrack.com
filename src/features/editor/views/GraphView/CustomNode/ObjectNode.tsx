import React, { useState, useRef, useEffect } from "react";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import useJson from "../../../../../store/useJson";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  parentPath?: NodeData["path"];
};

const Row = ({ row, x, y, index, parentPath }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string>(() => (row.value === null ? "null" : String(row.value)));
  const jsonStr = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  useEffect(() => {
    setDraft(row.value === null ? "null" : String(row.value));
  }, [row.value]);

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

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
      if (!parentPath) return;
      const key = row.key as string;
      const fullPath = [...parentPath, key];
      let newValue: any = draft;
      if (row.type === "number") newValue = Number(draft);
      else if (row.type === "boolean") newValue = draft === "true";
      else if (row.type === "null") newValue = null;

      setAtPath(parsed, fullPath, newValue);
      setJson(JSON.stringify(parsed, null, 2));
      setIsEditing(false);
    } catch (err) {
      console.warn("Failed to save row edit", err);
    }
  };

  const onCancel = () => {
    setDraft(row.value === null ? "null" : String(row.value));
    setIsEditing(false);
  };

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
      style={{ pointerEvents: "all" }}
    >
      <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
      {(!row.key || row.type === "object" || row.type === "array") ? (
        <TextRenderer>{getRowText()}</TextRenderer>
      ) : (
        !isEditing ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <TextRenderer>{getRowText()}</TextRenderer>
            <button
              onClick={e => { e.stopPropagation(); setIsEditing(true); setTimeout(() => inputRef.current?.focus(), 0); }}
              title="Edit"
            >
              ✎
            </button>
          </span>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }} onClick={e => e.stopPropagation()}>
            <input
              ref={inputRef}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              style={{ fontFamily: "monospace", fontSize: 12 }}
            />
            <button onClick={e => { e.stopPropagation(); onSave(); }} title="Save">Save</button>
            <button onClick={e => { e.stopPropagation(); onCancel(); }} title="Cancel">Cancel</button>
          </span>
        )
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
      <Row key={`${node.id}-${index}`} row={row} x={x} y={y} index={index} parentPath={node.path} />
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
