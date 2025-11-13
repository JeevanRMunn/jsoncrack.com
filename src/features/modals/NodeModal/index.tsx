import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { JSONPath } from "jsonpath-plus";
import toast from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) {
    const value = nodeRows[0].value;
    // For editing, return the raw value appropriately formatted
    if (typeof value === 'string') {
      // Don't wrap strings in quotes for editing unless they contain special characters
      return value;
    }
    return String(value);
  }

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
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState("");

  // Initialize edited content when entering edit mode
  React.useEffect(() => {
    if (isEditing && nodeData) {
      const content = normalizeNodeData(nodeData.text ?? []);
      setEditedContent(content);
    }
  }, [isEditing, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditedContent("");
  };

  const handleSave = () => {
    try {
      if (!nodeData?.path || nodeData.path.length === 0) {
        // Root level edit
        const parsedContent = JSON.parse(editedContent);
        setContents({ contents: JSON.stringify(parsedContent, null, 2) });
      } else {
        // Edit at specific path
        const currentJson = JSON.parse(getJson());

        // Parse the edited content - handle both primitives and objects
        let newValue;
        try {
          newValue = JSON.parse(editedContent);
        } catch {
          // If it's not valid JSON, check if it's a primitive value
          const trimmedContent = editedContent.trim();
          if (trimmedContent === 'true' || trimmedContent === 'false') {
            newValue = trimmedContent === 'true';
          } else if (!isNaN(Number(trimmedContent)) && trimmedContent !== '') {
            newValue = Number(trimmedContent);
          } else if (trimmedContent === 'null') {
            newValue = null;
          } else {
            // Treat as string, but remove quotes if they exist
            newValue = trimmedContent.startsWith('"') && trimmedContent.endsWith('"')
              ? trimmedContent.slice(1, -1)
              : trimmedContent;
          }
        }

        // Update the value at the specific path
        const updatedJson = updateJsonAtPath(currentJson, nodeData.path, newValue);
        setContents({ contents: JSON.stringify(updatedJson, null, 2) });
      }

      setIsEditing(false);
      onClose();
      toast.success("Node updated successfully");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update node. Please check your content.");
    }
  };

  // Helper function to update JSON at specific path
  const updateJsonAtPath = (obj: any, path: (string | number)[], newValue: any) => {
    const result = JSON.parse(JSON.stringify(obj)); // Deep clone
    let current = result;

    // Navigate to the parent of the target
    for (let i = 0; i < path.length - 1; i++) {
      if (current[path[i]] === undefined) {
        // Create missing path
        current[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
      }
      current = current[path[i]];
    }

    // Set the new value
    const lastKey = path[path.length - 1];
    current[lastKey] = newValue;
    return result;
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {!isEditing && (
                <Button
                  size="xs"
                  variant="light"
                  onClick={handleEdit}
                >
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {isEditing ? (
            <Stack gap="sm">
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.currentTarget.value)}
                minRows={6}
                maxRows={12}
                placeholder="Edit the JSON content..."
                styles={{
                  input: {
                    fontFamily: 'Monaco, "Roboto Mono", monospace',
                    fontSize: '12px'
                  }
                }}
              />
              <Group justify="flex-end">
                <Button
                  size="xs"
                  variant="light"
                  color="gray"
                  onClick={handleCancel}
                >
                  Cancel
                </Button>
                <Button
                  size="xs"
                  color="green"
                  onClick={handleSave}
                >
                  Save
                </Button>
              </Group>
            </Stack>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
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
