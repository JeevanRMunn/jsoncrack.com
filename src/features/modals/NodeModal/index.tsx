import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";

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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string | number>>({});
  const [isLoading, setIsLoading] = useState(false);
  const setContents = useFile(state => state.setContents);
  const format = useFile(state => state.format);
  const getContents = useFile(state => state.getContents);

  useEffect(() => {
    if (nodeData?.text && isEditing) {
      const initialValues: Record<string, string | number> = {};
      nodeData.text.forEach((row, index) => {
        if (row.type !== "array" && row.type !== "object") {
          const key = row.key || `value_${index}`;
          initialValues[key] = row.value ?? "";
        }
      });
      setEditValues(initialValues);
    }
  }, [nodeData, isEditing]);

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

      const currentContent = getContents();
      const currentJson = JSON.parse(currentContent);

      const newNodeValue: any = {};
      Object.entries(editValues).forEach(([key, value]) => {
        if (value === "true") newNodeValue[key] = true;
        else if (value === "false") newNodeValue[key] = false;
        else if (!isNaN(Number(value)) && value !== "") newNodeValue[key] = Number(value);
        else newNodeValue[key] = value;
      });

      const updatedJson = updateJsonAtPath(currentJson, nodeData.path, newNodeValue);
      const updatedContent = JSON.stringify(updatedJson, null, 2);

      setContents({
        contents: updatedContent,
        hasChanges: true,
        format,
      });

      toast.success("Node updated successfully!");
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving node:", error);
      toast.error("Failed to save node changes");
    } finally {
      setIsLoading(false);
    }
  };

  if (isEditing) {
    return (
      <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
        <Stack pb="sm" gap="sm">
          <Flex justify="space-between" align="center">
            <Text fz="sm" fw={600}>
              Edit Node
            </Text>
            <CloseButton onClick={() => setIsEditing(false)} />
          </Flex>

          <Text fz="xs" c="dimmed">
            Edit the values below and click Save to update
          </Text>

          <ScrollArea.Autosize mah={400} maw={500}>
            <Stack gap="md" pr="xs">
              {nodeData?.text.map((row, index) => {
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
            <Button variant="light" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={isLoading}>
              Save Changes
            </Button>
          </Group>
        </Stack>
      </Modal>
    );
  }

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
            <CodeHighlight
              code={normalizeNodeData(nodeData?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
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
        <Group justify="flex-end" mt="md">
          <Button variant="light" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
