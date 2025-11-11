import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  Flex,
  CloseButton,
  TextInput,
  Button,
  Group,
  Alert,
} from "@mantine/core";
import { MdWarning } from "react-icons/md";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
 
// Deep merge helper used for merging partial object edits into existing objects
const deepMerge = (target: any, source: any): any => {
  if (Array.isArray(target) || Array.isArray(source)) {
    return source;
  }
  if (typeof target === "object" && target !== null && typeof source === "object" && source !== null) {
    const result: any = { ...target };
    for (const key of Object.keys(source)) {
      const srcVal = source[key];
      const tgtVal = result[key];
      if (typeof srcVal === "object" && srcVal !== null && typeof tgtVal === "object" && tgtVal !== null && !Array.isArray(srcVal) && !Array.isArray(tgtVal)) {
        result[key] = deepMerge(tgtVal, srcVal);
      } else {
        result[key] = srcVal;
      }
    }
    return result;
  }
  return source;
};

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const selectedNode = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Extract the editable value from selected node
  useEffect(() => {
    if (selectedNode && opened) {
      const textRow = selectedNode.text?.[0];
      if (textRow) {
        // For leaf nodes (values), use the value
        if (!textRow.key) {
          setValue(String(textRow.value));
        } else if (textRow.type !== "object" && textRow.type !== "array") {
          // For object properties with scalar values
          setValue(String(textRow.value));
        }
      }
      setError(null);
    }
  }, [selectedNode, opened]);

  const handleSave = () => {
    try {
      if (!selectedNode?.path) {
        setError("Unable to determine node path");
        return;
      }

      // Parse current JSON
      const json = JSON.parse(contents);

      // Navigate to the node using the path and update it
      let current = json;
      const path = selectedNode.path;

      // Navigate to parent
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }

      // Attempt to parse the value as JSON if it looks like JSON
      let newValue: any = value;
      try {
        // Try to parse as number, boolean, or JSON
        if (value === "true" || value === "false") {
          newValue = JSON.parse(value);
        } else if (!isNaN(Number(value)) && value !== "") {
          newValue = Number(value);
        } else if (value.startsWith("{") || value.startsWith("[")) {
          newValue = JSON.parse(value);
        } else if (value === "null") {
          newValue = null;
        }
      } catch {
        // Keep as string if parsing fails
        newValue = value;
      }

      // Update the value (merge objects when appropriate to avoid wiping other fields)
      if (path.length > 0) {
        const key = path[path.length - 1];
        const existing = current[key];
        if (typeof existing === "object" && existing !== null && typeof newValue === "object" && newValue !== null && !Array.isArray(existing) && !Array.isArray(newValue)) {
          current[key] = deepMerge(existing, newValue);
        } else {
          current[key] = newValue;
        }
      }

      // Update the file contents
      const updatedJson = JSON.stringify(json, null, 2);
      setContents({ contents: updatedJson, hasChanges: true });
      setError(null);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update node value"
      );
    }
  };

  const handleCancel = () => {
    setValue("");
    setError(null);
    onClose();
  };

  const isEditable =
    selectedNode &&
    selectedNode.text &&
    selectedNode.text.length > 0 &&
    (selectedNode.text[0].type === "string" ||
      selectedNode.text[0].type === "number" ||
      selectedNode.text[0].type === "boolean" ||
      selectedNode.text[0].key !== null);

  return (
    <Modal
      size="md"
      opened={opened && (isEditable ?? false)}
      onClose={handleCancel}
      centered
      title="Edit Node Value"
      withCloseButton={false}
    >
      <Stack pb="sm" gap="md">
        {selectedNode && (
          <>
            <Stack gap="xs">
              <Text fz="sm" fw={500} c="dimmed">
                Path: {selectedNode.path?.join(" > ") || "root"}
              </Text>
            </Stack>

            <Stack gap="xs">
              <Text fz="sm" fw={500}>
                Value
              </Text>
              <TextInput
                placeholder="Enter new value"
                value={value}
                onChange={e => setValue(e.currentTarget.value)}
                error={error ? "Invalid value" : false}
                autoFocus
              />
              <Text fz="xs" c="dimmed">
                Tip: Enter JSON values like true/false/null, numbers, or strings
              </Text>
            </Stack>

            {error && (
              <Alert
                icon={<MdWarning size={16} />}
                title="Error"
                color="red"
                variant="light"
              >
                {error}
              </Alert>
            )}
          </>
        )}

        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
