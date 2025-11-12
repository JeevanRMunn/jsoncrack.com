import React, { useCallback, useState } from "react";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import { setJsonValue } from "./editHelpers";
import useGraph from "../stores/useGraph";
import { useModal } from "../../../../../store/useModal";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  path?: NodeData["path"];
  parentNode?: NodeData;
};

const Row = ({ row, x, y, index, path }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(String(row.value ?? ""));
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const startEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setInputValue(String(row.value ?? ""));
    const setSelectedNode = useGraph.getState().setSelectedNode;
    const setVisible = useModal.getState().setVisible;
    // open node modal for editing whole node (user preference)
    if (setSelectedNode && (path || row)) {
      setSelectedNode({ path, text: [row] } as any);
    }
    setVisible("NodeModal", true);
  }, [row.value, path]);

  React.useEffect(() => {
    if (editing && inputRef.current) {
      try {
        inputRef.current.focus();
        inputRef.current.select();
      } catch (err) {
        /* ignore */
      }
    }
  }, [editing]);

  const onSave = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!row.key) return;
    setJsonValue(path, row.key, inputValue, row.type as string);
    setEditing(false);
  }, [inputValue, row, path]);

  const onCancel = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setEditing(false);
    setInputValue(String(row.value ?? ""));
  }, [row.value]);

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
    >
      <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
      {!editing ? (
        <>
          <TextRenderer>{getRowText()}</TextRenderer>
          {row.type !== "object" && row.type !== "array" && (
            <Styled.StyledEditControls>
              {/* per-row edit activation now opens NodeModal; pencil removed */}
            </Styled.StyledEditControls>
          )}
        </>
      ) : (
        <>
            {/* using overlay editor for input to avoid foreignObject focus issues */}
            {/* still keep inline fallback for environments that may not support portal */}
            <input
              style={{ display: "none" }}
              ref={inputRef}
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onMouseDown={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSave(e as any);
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setEditing(false);
                  setInputValue(String(row.value ?? ""));
                }
              }}
            />
            <Styled.StyledEditControls>
              <Styled.StyledEditButton onClick={onSave} aria-label="Save">Save</Styled.StyledEditButton>
              <Styled.StyledEditButton onClick={onCancel} aria-label="Cancel">Cancel</Styled.StyledEditButton>
            </Styled.StyledEditControls>
        </>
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
    {/* Edit whole node button */}
    <div style={{ position: "absolute", right: 4, top: 4, pointerEvents: "all" }}>
      <button
        onClick={e => {
          e.stopPropagation();
          const setSelectedNode = useGraph.getState().setSelectedNode;
          const setVisible = useModal.getState().setVisible;
          if (setSelectedNode) setSelectedNode(node);
          setVisible("NodeModal", true);
        }}
        aria-label="Edit whole node"
        title="Edit whole node"
      >
        Edit
      </button>
    </div>
    {node.text.map((row, index) => (
      <Row key={`${node.id}-${index}`} row={row} x={x} y={y} index={index} path={node.path} parentNode={node} />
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
