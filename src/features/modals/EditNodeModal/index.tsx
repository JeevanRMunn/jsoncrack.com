import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Button, TextInput, Group } from "@mantine/core";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { modify, applyEdits } from "jsonc-parser";

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [editValues, setEditValues] = React.useState<Record<string, string>>({});

  // Initialize edit values when modal opens
  React.useEffect(() => {
    if (opened && nodeData) {
      const initial: Record<string, string> = {};
      nodeData.text.forEach(row => {
        if (row.key && row.type !== "array" && row.type !== "object") {
          initial[row.key] = String(row.value);
        }
      });
      setEditValues(initial);
    }
  }, [opened, nodeData]);

  const handleSave = () => {
    if (!nodeData || !nodeData.path) {
      onClose();
      return;
    }

    try {
      const json = useJson.getState().json;
      let newJson = json;

      // For each edited value, apply it to the JSON
      Object.entries(editValues).forEach(([key, value]) => {
        // Try to parse as JSON, fall back to string
        let parsedValue: any = value;
        try {
          parsedValue = JSON.parse(value);
        } catch (e) {
          // keep as string
          parsedValue = value;
        }

        // Build the path to this specific key
        const keyPath = [...(nodeData.path || []), key];
        
        // Apply the edit
        const edits = modify(newJson, keyPath as any, parsedValue, {
          formattingOptions: { insertSpaces: true, tabSize: 2 },
        });
        newJson = applyEdits(newJson, edits);
      });

      // Update both stores to sync graph and editor
      useJson.getState().setJson(newJson);
      useFile.getState().setContents({ 
        contents: newJson, 
        hasChanges: false, 
        skipUpdate: true 
      });

      onClose();
    } catch (error) {
      console.warn("Failed to save node edits", error);
    }
  };

  const handleCancel = () => {
    // Reset to original values
    const initial: Record<string, string> = {};
    if (nodeData) {
      nodeData.text.forEach(row => {
        if (row.key && row.type !== "array" && row.type !== "object") {
          initial[row.key] = String(row.value);
        }
      });
      setEditValues(initial);
    }
    onClose();
  };

  if (!nodeData) return null;

  // Filter to only editable fields (non-array, non-object fields with keys)
  const editableFields = nodeData.text.filter(
    row => row.key && row.type !== "array" && row.type !== "object"
  );

  return (
    <Modal
      size="md"
      opened={opened}
      onClose={handleCancel}
      centered
      title="Edit Node Values"
    >
      <Stack gap="md">
        {editableFields.length > 0 ? (
          <Stack gap="xs">
            {editableFields.map(row => (
              <div key={row.key}>
                <Text fz="xs" fw={500} mb={6}>
                  {row.key}
                </Text>
                <TextInput
                  value={editValues[row.key!] || ""}
                  onChange={(e) => {
                    const newValue = e.currentTarget?.value ?? "";
                    setEditValues(prev => ({
                      ...prev,
                      [row.key!]: newValue,
                    }))
                  }}
                  placeholder={String(row.value)}
                />
              </div>
            ))}
          </Stack>
        ) : (
          <Text c="dimmed" fz="sm">
            No editable fields in this node (arrays and objects cannot be edited inline)
          </Text>
        )}

        <Group justify="flex-end" mt="xl">
          <Button variant="default" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={editableFields.length === 0}>
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
