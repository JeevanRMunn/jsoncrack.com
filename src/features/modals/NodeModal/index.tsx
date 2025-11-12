import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { JSONPath } from "jsonpath-plus"
import toast from "react-hot-toast"
import type { NodeData } from "../../../types/graph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson"
import useGraph from "../../editor/views/GraphView/stores/useGraph";

const getValueAtPath = (json: string, path?: NodeData["path"]) => {
  try {
    const data = json?.trim() ? JSON.parse(json) : {}
    if (!path || path.length === 0) return data
    let cur: any = data
    for (let i = 0; i < path.length; i++) cur = cur?.[path[i] as any]
    return cur
  } catch {
    return undefined
  }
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

// Helper to update JSON at a specific path
const updateJsonAtPath = (json: string, path: NodeData["path"], newValue: string) => {
  const parsedJson = JSON.parse(json);
  
  if (!path || path.length === 0) {
    // Root level replacement
    return JSON.stringify(JSON.parse(newValue), null, 2);
  }
  
  // Navigate to parent and update the value
  let current = parsedJson;
  for (let i = 0; i < path.length - 1; i++) {
    current = current[path[i]];
  }
  
  const lastKey = path[path.length - 1];
  
  // Try to parse as JSON, otherwise treat as string
  try {
    current[lastKey] = JSON.parse(newValue);
  } catch {
    current[lastKey] = newValue;
  }
  
  return JSON.stringify(parsedJson, null, 2);
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  
  const currentValue = React.useMemo(
    () => getValueAtPath(contents, nodeData?.path),
    [contents, nodeData?.path]
  );

  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  
  // Initialize edit value when opening edit mode
  const handleEditClick = () => {
    setEditValue(
      typeof currentValue === "string" ? currentValue : JSON.stringify(currentValue, null, 2)
    );
    setIsEditing(true);
  };
  
  // Save changes
  const handleSave = () => {
    try {
      const currentJson = contents;
      const updatedJson = updateJsonAtPath(currentJson, nodeData?.path, editValue);
      setContents({ contents: updatedJson });
      setIsEditing(false);
      toast.success("Value updated successfully!");
    } catch (error) {
      toast.error("Invalid JSON format. Please check your input.");
      console.error(error);
    }
  };
  
  // Cancel editing
  const handleCancel = () => {
    setIsEditing(false);
    setEditValue("");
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
          
          {isEditing ? (
            <>
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.currentTarget.value)}
                placeholder="Edit value..."
                minRows={4}
                maxRows={10}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  },
                }}
              />
              <Group justify="flex-end" gap="xs">
                <Button size="xs" variant="default" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave}>
                  Save
                </Button>
              </Group>
            </>
          ) : (
            <>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={
                    typeof currentValue === "string"
                      ? currentValue
                      : JSON.stringify(currentValue, null, 2)
                  }
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
              <Group justify="flex-end">
                <Button size="xs" onClick={handleEditClick}>
                  Edit
                </Button>
              </Group>
            </>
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
