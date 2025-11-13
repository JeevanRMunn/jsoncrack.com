import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { LuPencil, LuCheck, LuX } from "react-icons/lu";
import { toast } from "react-hot-toast";
import styled from "styled-components";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

const StyledEditableContent = styled.div`
  border: 1px solid ${({ theme }) => theme.INTERACTIVE_NORMAL};
  border-radius: 4px;
  padding: 8px;
  background-color: ${({ theme }) => theme.BACKGROUND_SECONDARY};
  font-family: monospace;
  font-size: 12px;
  line-height: 1.5;
  
  textarea {
    width: 100%;
    min-height: 60px;
    font-family: monospace;
    font-size: 12px;
    border: none;
    background: transparent;
    color: inherit;
    resize: vertical;
    
    &:focus {
      outline: none;
    }
  }
`;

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

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Helper function to set value at JSON path while preserving formatting
const setValueAtPath = (json: string, path: NodeData["path"], newValue: unknown): string => {
  try {
    // Parse to understand the structure
    const obj = JSON.parse(json);

    if (!path || path.length === 0) {
      // Setting root value - have to reformat in this case
      return JSON.stringify(newValue, null, 2);
    }

    // Navigate to parent and get the old value
    let current = obj;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }

    const lastKey = path[path.length - 1];
    const oldValue = current[lastKey];
    current[lastKey] = newValue;

    // Convert old and new values to their JSON string representations
    const oldValueStr = JSON.stringify(oldValue);
    const newValueStr = JSON.stringify(newValue);

    // Try a simple text replacement first - this preserves formatting
    let result = json.replace(oldValueStr, newValueStr);

    // If the simple replace didn't work (value appears elsewhere), fall back to full reformat
    if (!result.includes(newValueStr) || result === json) {
      result = JSON.stringify(obj, null, 2);
    }

    return result;
  } catch (error) {
    throw new Error("Failed to update JSON: Invalid JSON structure");
  }
};

// Handle editing a complex object - merge edited properties back
const handleComplexObjectEdit = (json: string, nodeData: NodeData, editedJson: string): string => {
  try {
    const originalObj = JSON.parse(json);
    const editedObj = JSON.parse(editedJson);

    if (!nodeData.path || nodeData.path.length === 0) {
      // Root object - replace it entirely
      return editedJson;
    }

    // Navigate to the target object in the original
    let current = originalObj;
    for (let i = 0; i < nodeData.path.length - 1; i++) {
      current = current[nodeData.path[i]];
    }

    const lastKey = nodeData.path[nodeData.path.length - 1];
    const targetObject = current[lastKey];

    // Merge edited properties into the original object
    const mergedObject = {
      ...targetObject,
      ...editedObj,
    };

    current[lastKey] = mergedObject;

    // Serialize the updated object back to JSON string, trying to preserve formatting
    const oldObjectStr = JSON.stringify(targetObject);
    const newObjectStr = JSON.stringify(mergedObject);

    let result = json.replace(oldObjectStr, newObjectStr);

    // If replacement didn't work, fall back to full reformat
    if (!result.includes(newObjectStr) || result === json) {
      result = JSON.stringify(originalObj, null, 2);
    }

    return result;
  } catch (error) {
    throw new Error("Failed to update complex object");
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>("");
  const [editingKey, setEditingKey] = React.useState<string | null>(null);
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  React.useEffect(() => {
    if (nodeData?.text && nodeData.text.length >= 1) {
      setEditValue(normalizeNodeData(nodeData.text));
      // Reset editing key when node changes
      setEditingKey(null);
    }
  }, [nodeData]);

  const handleEditClick = () => {
    setIsEditMode(true);
  };

  const handleSave = () => {
    if (!nodeData?.path) {
      toast.error("Cannot edit root node");
      return;
    }

    try {
      // Check if we're editing a single simple value
      const isSingleValue = nodeData.text.length === 1 && !nodeData.text[0].key;
      
      let newValue: unknown = editValue;
      if (editValue === "true") newValue = true;
      else if (editValue === "false") newValue = false;
      else if (editValue === "null") newValue = null;
      else if (!isNaN(Number(editValue))) newValue = Number(editValue);

      const updatedJson = isSingleValue 
        ? setValueAtPath(json, nodeData.path, newValue)
        : handleComplexObjectEdit(json, nodeData, editValue);
      
      // Update both stores with the same JSON string to keep them in sync
      useFile.setState({ 
        contents: updatedJson,
        hasChanges: true 
      });
      
      useJson.setState({ json: updatedJson });
      useGraph.getState().setGraph(updatedJson);
      
      setIsEditMode(false);
      setEditingKey(null);
      toast.success("Node value updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update value");
    }
  };

  const handleCancel = () => {
    if (nodeData?.text) {
      setEditValue(normalizeNodeData(nodeData.text));
    }
    setIsEditMode(false);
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
          
          {!isEditMode ? (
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
            <StyledEditableContent>
              <textarea
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                autoFocus
              />
            </StyledEditableContent>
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

        {!isEditMode ? (
          <Button
            leftSection={<LuPencil size={14} />}
            variant="default"
            size="sm"
            onClick={handleEditClick}
            mt="xs"
          >
            Edit Value
          </Button>
        ) : (
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              size="sm"
              leftSection={<LuX size={14} />}
              onClick={handleCancel}
            >
              Cancel
            </Button>
            <Button
              variant="filled"
              size="sm"
              leftSection={<LuCheck size={14} />}
              onClick={handleSave}
            >
              Save
            </Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
