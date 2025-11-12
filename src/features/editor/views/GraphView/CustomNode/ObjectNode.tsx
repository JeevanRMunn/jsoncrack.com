import React, { useState } from "react";
import type { CustomNodeProps } from ".";
import { NODE_DIMENSIONS } from "../../../../../constants/graph";
import { coerceInputValue, updateJsonAtPath } from "../../../../../lib/utils/jsonMutator";
import useFile from "../../../../../store/useFile";
import useJson from "../../../../../store/useJson";
import type { NodeData } from "../../../../../types/graph";
import { TextRenderer } from "./TextRenderer";
import * as Styled from "./styles";

type RowProps = {
  row: NodeData["text"][number];
  x: number;
  y: number;
  index: number;
  isEditing: boolean;
  editValues: Record<string, string>;
  onFieldChange: (key: string, value: string) => void;
};

const Row = ({ row, x, y, index, isEditing, editValues, onFieldChange }: RowProps) => {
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
      {isEditing && row.type !== "object" && row.type !== "array" && row.key ? (
        <Styled.StyledInlineInput
          value={editValues[row.key] ?? ""}
          onChange={e => onFieldChange(row.key as string, e.target.value)}
          onClick={e => {
            e.stopPropagation();
            e.preventDefault();
          }}
        />
      ) : (
        <TextRenderer>{getRowText()}</TextRenderer>
      )}
    </Styled.StyledRow>
  );
};

const Node = ({ node, x, y }: CustomNodeProps) => {
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const beginEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();
    // Initialize edit values from current node data
    const initialValues: Record<string, string> = {};
    node.text.forEach(row => {
      if (row.key && row.type !== "object" && row.type !== "array") {
        initialValues[row.key] = String(row.value ?? "");
      }
    });
    setEditValues(initialValues);
    setIsEditing(true);
  };

  const cancelEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();
    setIsEditing(false);
    setEditValues({});
  };

  const saveEdit: React.MouseEventHandler<HTMLButtonElement> = e => {
    e.stopPropagation();
    e.preventDefault();

    const current = useJson.getState().getJson();
    let updated = current;

    // Update each edited field
    Object.entries(editValues).forEach(([key, value]) => {
      const originalRow = node.text.find(r => r.key === key);
      if (!originalRow || !node.path) return;

      const coerced = coerceInputValue(
        value,
        originalRow.type === "null" ? undefined : originalRow.type
      );
      const childPath = [...node.path, key];
      updated = updateJsonAtPath(updated, childPath, coerced);
    });

    setContents({ contents: updated });
    setIsEditing(false);
    setEditValues({});
  };

  const handleFieldChange = (key: string, value: string) => {
    setEditValues(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Styled.StyledForeignObject
      data-id={`node-${node.id}`}
      width={node.width}
      height={node.height}
      x={0}
      y={0}
      $isObject
    >
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        {node.text.map((row, index) => (
          <Row
            key={`${node.id}-${index}`}
            row={row}
            x={x}
            y={y}
            index={index}
            isEditing={isEditing}
            editValues={editValues}
            onFieldChange={handleFieldChange}
          />
        ))}
        {node.path && (
          <div
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              display: "flex",
              gap: 4,
            }}
            onClick={e => {
              e.stopPropagation();
              e.preventDefault();
            }}
          >
            {isEditing ? (
              <>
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
              </>
            ) : (
              <Styled.StyledEditButton className="node-edit-btn" onClick={beginEdit}>
                Edit
              </Styled.StyledEditButton>
            )}
          </div>
        )}
      </div>
    </Styled.StyledForeignObject>
  );
};

function propsAreEqual(prev: CustomNodeProps, next: CustomNodeProps) {
  return (
    JSON.stringify(prev.node.text) === JSON.stringify(next.node.text) &&
    prev.node.width === next.node.width
  );
}

export const ObjectNode = React.memo(Node, propsAreEqual);
