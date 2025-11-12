import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  Group,
  Button,
  Textarea,
  Alert,
} from "@mantine/core";
import { useModal } from "../../../store/useModal";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const setVisible = useModal(state => state.setVisible);
  const [editValue, setEditValue] = React.useState<string>("");
  const [error, setError] = React.useState<string>("");

  React.useEffect(() => {
    if (opened && nodeData) {
      // Build the current value for editing
      const currentValue = buildEditableValue(nodeData);
      setEditValue(currentValue);
      setError("");
    }
  }, [opened, nodeData]);

  const buildEditableValue = (nodeData: any): string => {
    if (!nodeData.text || nodeData.text.length === 0) return "";
    if (nodeData.text.length === 1 && !nodeData.text[0].key) return String(nodeData.text[0].value);

    const obj: Record<string, any> = {};
    nodeData.text.forEach((row: any) => {
      if (row.type !== "array" && row.type !== "object") {
        if (row.key) {
          obj[row.key] = tryParseValue(row.value);
        }
      }
    });
    return JSON.stringify(obj, null, 2);
  };

  const tryParseValue = (value: any): any => {
    if (value === null || value === undefined) return value;
    if (value === "true") return true;
    if (value === "false") return false;
    const num = Number(value);
    if (!isNaN(num)) return num;
    return value;
  };

  const handleSave = () => {
    try {
      setError("");
      
      // Parse the edited value
      let newValue: any;
      try {
        newValue = JSON.parse(editValue);
      } catch {
        newValue = editValue; // If not JSON, treat as string
      }

      if (!nodeData?.path) {
        setError("Unable to determine node path");
        return;
      }

      // Update the JSON by navigating to the path and replacing the value
      const parsedJson = JSON.parse(json);
      const updatedJson = updateJsonAtPath(parsedJson, nodeData.path, newValue);
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);
      
      // Update both the file contents (left editor) and the JSON state
      setContents({ contents: updatedJsonString, hasChanges: true });

      // Close the current modal and notify
      setVisible("EditNodeModal", false);
      setVisible("NodeModal", false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "An error occurred while saving");
    }
  };

  const updateJsonAtPath = (obj: any, path: any[], newValue: any): any => {
    if (!path || path.length === 0) return newValue;

    const clonedObj = JSON.parse(JSON.stringify(obj));
    let current = clonedObj;

    // Navigate to the parent of the target
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }

    // Update the target value
    current[path[path.length - 1]] = newValue;
    return clonedObj;
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Edit Node" centered>
      <Stack gap="md">
        {error && (
          <Alert title="Error" color="red">
            {error}
          </Alert>
        )}
        <div>
          <Text fz="sm" fw={500} mb="xs">
            Edit Value
          </Text>
          <Textarea
            placeholder="Enter JSON or text value"
            value={editValue}
            onChange={e => setEditValue(e.currentTarget.value)}
            minRows={6}
            styles={{
              input: {
                fontFamily: "monospace",
                fontSize: "12px",
              },
            }}
          />
        </div>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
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
