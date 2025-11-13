import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Flex, CloseButton, Button, TextInput, Alert, Divider } from "@mantine/core";
import type { NodeData, NodeRow } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import { useModal } from "../../../store/useModal";

type EditableField = {
  key: string;
  value: string | number | boolean | null;
  type: NodeRow["type"];
  originalIndex: number;
};

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Extract editable fields from node data (only primitive values, not nested objects/arrays)
const getEditableFields = (nodeRows: NodeData["text"]): EditableField[] => {
  if (!nodeRows || nodeRows.length === 0) return [];
  
  return nodeRows
    .map((row, index) => ({
      key: row.key ?? "",
      value: row.value,
      type: row.type,
      originalIndex: index,
    }))
    .filter(field => field.type !== "array" && field.type !== "object");
};

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const format = useFile(state => state.format);
  const setVisible = useModal(state => state.setVisible);
  
  const [fields, setFields] = React.useState<EditableField[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (opened && nodeData) {
      setFields(getEditableFields(nodeData.text ?? []));
      setError(null);
    }
  }, [opened, nodeData]);

  const handleFieldChange = React.useCallback((index: number, newValue: string) => {
    setFields(prev => {
      const updated = [...prev];
      const field = updated[index];
      
      // Try to parse the value based on the original type
      if (field.type === "number") {
        const num = parseFloat(newValue);
        updated[index] = { ...field, value: isNaN(num) ? newValue : num };
      } else if (field.type === "boolean") {
        if (newValue === "true" || newValue === "false") {
          updated[index] = { ...field, value: newValue === "true" };
        } else {
          updated[index] = { ...field, value: newValue };
        }
      } else if (field.type === "null") {
        updated[index] = { ...field, value: newValue === "null" ? null : newValue };
      } else {
        updated[index] = { ...field, value: newValue };
      }
      
      return updated;
    });
    setError(null);
  }, []);

  const handleSave = React.useCallback(() => {
    if (!nodeData?.path) {
      setError("Cannot determine node path");
      return;
    }

    try {
      // Parse the current JSON from the file contents
      const parsedJson = JSON.parse(contents);
      const path = nodeData.path;

      // Navigate to the target object in the JSON
      let target = parsedJson;
      for (let i = 0; i < path.length; i++) {
        target = target[path[i]];
      }

      // Update only the primitive values that were edited
      fields.forEach(field => {
        if (field.key) {
          // Validate and convert the value based on type
          let finalValue: any = field.value;
          
          if (field.type === "number") {
            finalValue = typeof field.value === "number" ? field.value : parseFloat(String(field.value));
            if (isNaN(finalValue)) {
              throw new Error(`Invalid number value for "${field.key}"`);
            }
          } else if (field.type === "boolean") {
            if (typeof field.value === "boolean") {
              finalValue = field.value;
            } else if (field.value === "true" || field.value === "false") {
              finalValue = field.value === "true";
            } else {
              throw new Error(`Invalid boolean value for "${field.key}". Must be true or false.`);
            }
          } else if (field.type === "null") {
            finalValue = field.value === "null" || field.value === null ? null : field.value;
          }
          
          target[field.key] = finalValue;
        }
      });

      // Update both the file contents and trigger graph update
      const updatedJson = JSON.stringify(parsedJson, null, 2);
      setContents({ contents: updatedJson, hasChanges: true });

      // Close the modal
      onClose();
      setVisible("NodeModal", false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid value format");
    }
  }, [fields, contents, nodeData, setContents, onClose, setVisible]);

  const handleCancel = React.useCallback(() => {
    setError(null);
    onClose();
    setVisible("NodeModal", true);
  }, [onClose, setVisible]);

  // Don't show edit modal if there are no editable fields
  if (fields.length === 0 && opened) {
    return (
      <Modal size="md" opened={opened} onClose={handleCancel} centered withCloseButton={false}>
        <Stack pb="sm" gap="sm">
          <Flex justify="space-between" align="center">
            <Text fz="lg" fw={600}>
              Edit Node
            </Text>
            <CloseButton onClick={handleCancel} />
          </Flex>
          <Alert color="yellow" title="No Editable Fields">
            This node contains only nested objects or arrays. Edit the child nodes instead.
          </Alert>
          <Flex gap="sm" justify="flex-end">
            <Button onClick={handleCancel}>Close</Button>
          </Flex>
        </Stack>
      </Modal>
    );
  }

  return (
    <Modal size="lg" opened={opened} onClose={handleCancel} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="lg" fw={600}>
            Edit Node
          </Text>
          <CloseButton onClick={handleCancel} />
        </Flex>

        <Stack gap="xs">
          <Text fz="xs" fw={500} c="dimmed">
            JSON Path: {jsonPathToString(nodeData?.path)}
          </Text>
          <Text fz="xs" c="dimmed">
            Edit the values below. Keys cannot be changed.
          </Text>
        </Stack>

        <Divider />

        <Stack gap="md">
          {fields.map((field, index) => (
            <Stack key={index} gap={4}>
              <Text fz="xs" fw={500} c="dimmed">
                {field.key}:
              </Text>
              <TextInput
                value={String(field.value ?? "")}
                onChange={(e) => handleFieldChange(index, e.currentTarget.value)}
                placeholder={`Enter ${field.type} value`}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "13px",
                  },
                }}
              />
              <Text fz="xs" c="dimmed">
                Type: {field.type}
              </Text>
            </Stack>
          ))}
        </Stack>

        {error && (
          <Alert color="red" title="Error" variant="light">
            {error}
          </Alert>
        )}

        <Flex gap="sm" justify="flex-end">
          <Button variant="default" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            Save Changes
          </Button>
        </Flex>
      </Stack>
    </Modal>
  );
};
