import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton } from "@mantine/core";
import { TextInput, Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

// Filter out array and object fields from node data
const filterPrimitiveRows = (nodeRows: NodeData["text"]) => {
  if (!nodeRows) return [];
  return nodeRows.filter(row => row.type !== "array" && row.type !== "object");
};

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Get the full original value at the path
const getValueAtPath = (json: string, path: NodeData["path"]): unknown => {
  try {
    const obj = JSON.parse(json);
    
    if (!path || path.length === 0) {
      return obj;
    }

    let current = obj;
    for (let i = 0; i < path.length; i++) {
      current = current[path[i]];
    }
    
    return current;
  } catch (error) {
    return null;
  }
};

// Helper function to set value at JSON path while preserving formatting
const setValueAtPath = (json: string, path: NodeData["path"], newValue: unknown): string => {
  try {
    const obj = JSON.parse(json);

    if (!path || path.length === 0) {
      return JSON.stringify(newValue, null, 2);
    }

    // Navigate to parent
    let current = obj;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }

    const lastKey = path[path.length - 1];
    const oldValue = current[lastKey];
    current[lastKey] = newValue;

    // Try to preserve formatting with simple replacement
    const oldValueStr = JSON.stringify(oldValue);
    const newValueStr = JSON.stringify(newValue);
    let result = json.replace(oldValueStr, newValueStr);

    // Fall back to full reformat if needed
    if (!result.includes(newValueStr) || result === json) {
      result = JSON.stringify(obj, null, 2);
    }

    return result;
  } catch (error) {
    throw new Error("Failed to update JSON: Invalid JSON structure");
  }
};

// Convert edited rows back to proper value format, merging with original
const convertEditedRowsToValue = (editedRows: NodeData["text"], originalValue: unknown): unknown => {
  // Single primitive value
  if (editedRows.length === 1 && !editedRows[0].key) {
    const val = editedRows[0].value;
    // Try to parse to correct type
    if (val === "true") return true;
    if (val === "false") return false;
    if (val === "null") return null;
    if (typeof val === "string" && val.trim() !== "" && !isNaN(Number(val))) return Number(val);
    return val;
  }

  // Start with the complete original value to preserve ALL fields
  let result: Record<string, unknown> = {};
  
  if (typeof originalValue === 'object' && originalValue !== null && !Array.isArray(originalValue)) {
    // Deep clone to preserve all nested structures
    result = JSON.parse(JSON.stringify(originalValue));
  }
  
  // Only update the specific fields that were edited
  editedRows.forEach(row => {
    if (row.key) {
      const val = row.value;
      // Try to parse value to correct type
      if (val === "true") {
        result[row.key] = true;
      } else if (val === "false") {
        result[row.key] = false;
      } else if (val === "null") {
        result[row.key] = null;
      } else if (typeof val === "string" && val.trim() !== "" && !isNaN(Number(val))) {
        result[row.key] = Number(val);
      } else {
        result[row.key] = val;
      }
    }
  });
  
  return result;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedRows, setEditedRows] = React.useState<NodeData["text"]>([]);
  const json = useJson(state => state.json);

  const resetEditedRows = () => {
    // Only include primitive fields (not arrays or objects)
    const primitiveRows = filterPrimitiveRows(nodeData?.text ?? []);
    setEditedRows(JSON.parse(JSON.stringify(primitiveRows)));
  };

  React.useEffect(() => {
    if (!opened) {
      setIsEditing(false);
    }
  }, [opened]);

  const handleSave = () => {
    if (!nodeData?.path) {
      return;
    }

    try {
      // Get the complete original value at this path
      const originalValue = getValueAtPath(json, nodeData.path);
      
      // Convert edited rows, merging with original to preserve nested objects
      const newValue = convertEditedRowsToValue(editedRows, originalValue);
      
      // Update JSON at the path
      const updatedJson = setValueAtPath(json, nodeData.path, newValue);
      
      // Update all stores to keep them in sync
      useFile.setState({ 
        contents: updatedJson,
        hasChanges: true 
      });
      
      useJson.setState({ json: updatedJson });
      useGraph.getState().setGraph(updatedJson);
      
      setIsEditing(false);
      onClose?.();
    } catch (error) {
      console.error("Failed to update value:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    resetEditedRows();
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex align="center" gap="xs">
              {!isEditing ? (
                <Button
                  color="blue"
                  size="xs"
                  onClick={() => {
                    resetEditedRows();
                    setIsEditing(true);
                  }}
                >
                  Edit
                </Button>
              ) : (
                <Group gap="xs">
                  <Button
                    color="green"
                    size="xs"
                    onClick={handleSave}
                  >
                    Save
                  </Button>
                  <Button
                    color="gray"
                    size="xs"
                    onClick={handleCancel}
                  >
                    Cancel
                  </Button>
                </Group>
              )}

              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          {/* content area: view or edit */}
          {!isEditing ? (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <Stack gap="xs">
                {/* primitive single value (no key) */}
                {editedRows && editedRows.length === 1 && !editedRows[0].key ? (
                  <TextInput
                    label={editedRows[0].type || "value"}
                    value={String(editedRows[0].value ?? "")}
                    onChange={e => setEditedRows([{ ...editedRows[0], value: e.target.value }])}
                  />
                ) : (
                  // render editable fields for each row
                  editedRows?.map((row, idx) => (
                    <Group key={idx} align="center" gap="sm">
                      <Text
                        size="sm"
                        fw={500}
                        style={{ minWidth: 140, textAlign: 'center' }}
                      >
                        {row.key}
                      </Text>
                      <TextInput
                        value={row.value ?? ""}
                        onChange={e => {
                          const copy = JSON.parse(JSON.stringify(editedRows));
                          copy[idx].value = e.target.value;
                          setEditedRows(copy);
                        }}
                        placeholder="value"
                        style={{ flex: 1 }}
                      />
                    </Group>
                  ))
                )}
              </Stack>
            </ScrollArea.Autosize>
          )}
        </Stack>
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={600}>
          <CodeHighlight
            code={jsonPathToString(nodeData?.path)}
            miw={350}
            mah={250}
            language="json"
            copyLabel="Copy to clipboard"
            copiedLabel="Copied to clipboard"
            withCopyButton
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};