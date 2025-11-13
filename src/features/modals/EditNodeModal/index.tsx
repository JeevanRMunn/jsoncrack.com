import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  Button,
  Group,
  TextInput,
  ScrollArea,
  Flex,
  CloseButton,
  Alert,
} from "@mantine/core";
import { toast } from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

// Function to update JSON at a given path
const updateJsonAtPath = (json: any, path: (string | number)[] | undefined, newValue: any): any => {
  if (!path || path.length === 0) {
    return newValue;
  }

  const deepClone = (obj: any): any => {
    if (Array.isArray(obj)) return obj.map(deepClone);
    if (obj !== null && typeof obj === "object") return Object.assign({}, obj);
    return obj;
  };

  const result = deepClone(json);
  let current = result;

  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!(key in current)) {
      current[key] = typeof path[i + 1] === "number" ? [] : {};
    }
    current = current[key];
  }

  const lastKey = path[path.length - 1];
  current[lastKey] = newValue;

  return result;
};

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setContents = useFile(state => state.setContents);
  const format = useFile(state => state.format);
  const getContents = useFile(state => state.getContents);

  const [editValues, setEditValues] = useState<Record<string, string | number>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (nodeData?.text) {
      const initialValues: Record<string, string | number> = {};
      nodeData.text.forEach((row, index) => {
        if (row.type !== "array" && row.type !== "object") {
          const key = row.key || `value_${index}`;
          initialValues[key] = row.value ?? "";
        }
      });
      setEditValues(initialValues);
    }
  }, [nodeData, opened]);

  const handleChange = (key: string, value: string | number) => {
    setEditValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setIsLoading(true);

      if (!nodeData?.path) {
        toast.error("Unable to determine node path");
        return;
      }

      // Get current JSON
      const currentContent = getContents();
      const currentJson = JSON.parse(currentContent);

      // Build new object from edited values
      const newNodeValue: any = {};
      Object.entries(editValues).forEach(([key, value]) => {
        // Try to parse as JSON number or boolean if possible
        if (value === "true") newNodeValue[key] = true;
        else if (value === "false") newNodeValue[key] = false;
        else if (!isNaN(Number(value)) && value !== "") newNodeValue[key] = Number(value);
        else newNodeValue[key] = value;
      });

      // Update JSON at the selected node's path
      const updatedJson = updateJsonAtPath(currentJson, nodeData.path, newNodeValue);
      const updatedContent = JSON.stringify(updatedJson, null, 2);

      // Update file and trigger graph update
      setContents({
        contents: updatedContent,
        hasChanges: true,
        format,
      });

      toast.success("Node updated successfully!");
      onClose();
    } catch (error) {
      console.error("Error saving node:", error);
      toast.error("Failed to save node changes");
    } finally {
      setIsLoading(false);
    }
  };

  if (!nodeData) {
    return null;
  }

  return (
    <Modal
      size="auto"
      opened={opened}
      onClose={onClose}
      centered
      withCloseButton={false}
      title="Edit Node"
    >
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500} c="dimmed">
            Edit the values below and click Save to update
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        <ScrollArea.Autosize mah={400} maw={500}>
          <Stack gap="md" pr="xs">
            {nodeData.text.map((row, index) => {
              if (row.type === "array" || row.type === "object") {
                return null;
              }

              const key = row.key || `value_${index}`;
              return (
                <div key={`${nodeData.id}-${index}`}>
                  <TextInput
                    label={row.key || "Value"}
                    placeholder={String(row.value)}
                    value={String(editValues[key] ?? "")}
                    onChange={e => handleChange(key, e.currentTarget.value)}
                    description={row.key ? `Current: ${row.value}` : ""}
                  />
                </div>
              );
            })}
          </Stack>
        </ScrollArea.Autosize>

        <Group justify="flex-end" mt="md">
          <Button variant="light" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} loading={isLoading}>
            Save Changes
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
