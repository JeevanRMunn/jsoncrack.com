import React from "react";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";
import useGraph from "../stores/useGraph";
import { useModal } from "../../../../../store/useModal";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
};

const Row = ({ row, x, y, index }: RowProps) => {
  const rowPosition = index * NODE_DIMENSIONS.ROW_HEIGHT;

  const getRowText = () => {
    if (row.type === "object") return `{${row.childrenCount ?? 0} keys}`;
    if (row.type === "array") return `[${row.childrenCount ?? 0} items]`;
    return row.value;
  };

  return (
    <Styled.StyledRow
      $value={row.value}
      data-key={`${row.key}: ${row.value}`}
      data-x={x}
      data-y={y + rowPosition}
    >
      <Styled.StyledKey $type="object">{row.key}: </Styled.StyledKey>
      <TextRenderer>{getRowText()}</TextRenderer>
    </Styled.StyledRow>
  );
};

const Node = ({ node, x, y, onClick }: CustomNodeProps) => {
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setVisible = useModal(state => state.setVisible);

  const handleEditClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setSelectedNode(node);
    setVisible("EditNodeModal", true);
  };

  return (
  <Styled.StyledForeignObject
    data-id={`node-${node.id}`}
    width={node.width}
    height={node.height}
    x={0}
    y={0}
    $isObject
    onClick={onClick}
    style={{ cursor: "pointer", position: "relative" }}
  >
    <div style={{ position: "relative" }}>
      {node.text.map((row, index) => (
        <Row key={`${node.id}-${index}`} row={row} x={x} y={y} index={index} />
      ))}
      <button
        onClick={handleEditClick}
        style={{
          position: "absolute",
          right: 4,
          top: 2,
          fontSize: "10px",
          padding: "2px 6px",
          cursor: "pointer",
          zIndex: 10,
          pointerEvents: "all",
        }}
      >
        Edit
      </button>
    </div>
  </Styled.StyledForeignObject>
  );
};

const normalize = (rows: NodeData["text"]) => {
  if (!rows || rows.length === 0) return {};
  if (rows.length === 1 && !rows[0].key) return rows[0].value;

  const obj: Record<string, any> = {};
  rows.forEach(r => {
    if (r.key && r.type !== "array" && r.type !== "object") {
      obj[r.key] = r.value;
    }
  });
  return obj;
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return (
    JSON.stringify(prev.node.text) === JSON.stringify(next.node.text) &&
    prev.node.width === next.node.width
  );
}

export const ObjectNode = React.memo(Node, propsAreEqual);
