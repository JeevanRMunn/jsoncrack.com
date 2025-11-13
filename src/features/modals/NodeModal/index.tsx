import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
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

// Get the full original object at the path (preserving nested structures)
const getOriginalObjectAtPath = (json: string, path: (string | number)[]): any => {
  try {
    const obj = JSON.parse(json);
    if (path.length === 0) return obj;
    
    let current = obj;
    for (let i = 0; i < path.length; i++) {
      current = current[path[i]];
    }
    return current;
  } catch (error) {
    console.error("Error getting original object:", error);
    return null;
  }
};

// Merge edited primitive fields back into the original object
const mergeEditedFields = (json: string, path: (string | number)[], editedFields: any): string => {
  try {
    const obj = deepClone(JSON.parse(json));
    
    if (path.length === 0) {
      // Merging at root level
      if (typeof editedFields === "object" && editedFields !== null) {
        Object.assign(obj, editedFields);
      }
      return JSON.stringify(obj, null, 2);
    }
    
    let current = obj;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }
    
    const lastKey = path[path.length - 1];
    const originalValue = current[lastKey];
    
    // If the original value was an object, merge the edited fields into it
    if (typeof originalValue === "object" && originalValue !== null && typeof editedFields === "object") {
      current[lastKey] = { ...originalValue, ...editedFields };
    } else {
      current[lastKey] = editedFields;
    }
    
    return JSON.stringify(obj, null, 2);
  } catch (error) {
    console.error("Error merging edited fields:", error);
    return json;
  }
};

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Deep clone an object to avoid mutations
const deepClone = (obj: any): any => {
  if (obj === null || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(item => deepClone(item));
  const cloned: any = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  return cloned;
};

// Update a value in JSON at a specific path
const updateJsonAtPath = (json: string, path: (string | number)[], newValue: any): string => {
  try {
    const obj = deepClone(JSON.parse(json));
    
    if (path.length === 0) return JSON.stringify(newValue);
    
    let current = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      if (!(key in current)) {
        current[key] = typeof path[i + 1] === "number" ? [] : {};
      }
      current = current[key];
    }
    
    const lastKey = path[path.length - 1];
    current[lastKey] = newValue;
    return JSON.stringify(obj, null, 2);
  } catch (error) {
    console.error("Error updating JSON:", error);
    return json;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editedValue, setEditedValue] = useState("");

  useEffect(() => {
    if (nodeData && isEditing) {
      setEditedValue(normalizeNodeData(nodeData.text ?? []));
    }
  }, [nodeData, isEditing]);

  const handleEdit = () => {
    setEditedValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      if (!nodeData?.path) return;
      
      // Parse the edited value
      let parsedValue: any;
      try {
        parsedValue = JSON.parse(editedValue);
      } catch {
        // If not valid JSON, treat as string
        parsedValue = editedValue;
      }

      // Get the original object to preserve nested structures
      const originalObject = getOriginalObjectAtPath(json, nodeData.path);
      
      let updatedJson: string;
      
      // If original is an object and we're editing multiple fields
      if (typeof originalObject === "object" && originalObject !== null && !Array.isArray(originalObject)) {
        // Merge edited fields back into original object
        updatedJson = mergeEditedFields(json, nodeData.path, parsedValue);
      } else {
        // Simple replacement for non-objects or single values
        updatedJson = updateJsonAtPath(json, nodeData.path, parsedValue);
      }
      
      // Update both the file contents (left editor) and the JSON/graph state
      useFile.getState().setContents({ 
        contents: updatedJson, 
        hasChanges: false,
        skipUpdate: false 
      });
      
      setIsEditing(false);
      setEditedValue("");
    } catch (error) {
      console.error("Error saving changes:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditedValue("");
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={editedValue}
                onChange={(e) => setEditedValue(e.currentTarget.value)}
                placeholder="Enter new value"
                minRows={6}
                maxRows={10}
                style={{ width: "100%", minWidth: 350 }}
              />
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            )}
          </ScrollArea.Autosize>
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
        <Group grow>
          {!isEditing ? (
            <Button onClick={handleEdit} variant="filled" color="blue">
              Edit
            </Button>
          ) : (
            <>
              <Button onClick={handleSave} variant="filled" color="green">
                Save
              </Button>
              <Button onClick={handleCancel} variant="default">
                Cancel
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
};
