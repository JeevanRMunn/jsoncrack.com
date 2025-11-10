import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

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

// Update JSON at a specific path
const updateJsonAtPath = (jsonStr: string, path: NodeData["path"], newValue: any) => {
  try {
    const json = JSON.parse(jsonStr);
    
    if (!path || path.length === 0) {
      // Root level update
      return JSON.stringify(newValue, null, 2);
    }

    // Navigate to the parent and update the value
    let current = json;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }
    
    const lastKey = path[path.length - 1];
    
    // If newValue is an object, merge the properties
    if (typeof newValue === 'object' && !Array.isArray(newValue) && newValue !== null) {
      if (typeof current[lastKey] === 'object' && !Array.isArray(current[lastKey]) && current[lastKey] !== null) {
        // Merge with existing object
        current[lastKey] = { ...current[lastKey], ...newValue };
      } else {
        current[lastKey] = newValue;
      }
    } else {
      current[lastKey] = newValue;
    }
    
    return JSON.stringify(json, null, 2);
  } catch (error) {
    throw new Error("Failed to update JSON");
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState("");
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);

  React.useEffect(() => {
    if (opened && nodeData) {
      setEditedContent(normalizeNodeData(nodeData.text));
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  };

  const handleSave = () => {
    try {
      // Parse the edited content to validate it
      const newValue = JSON.parse(editedContent);
      
      // Get the current JSON
      const currentJson = getJson();
      
      // Update the JSON at the specific path
      const updatedJson = updateJsonAtPath(currentJson, nodeData?.path, newValue);
      
      // Update the store which will trigger re-render of both editor and graph
      setJson(updatedJson, true);
      
      setIsEditing(false);
      toast.success("Node updated successfully!");
    } catch (error) {
      toast.error("Invalid JSON format. Please check your input.");
    }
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
            <Textarea
              value={editedContent}
              onChange={(e) => setEditedContent(e.currentTarget.value)}
              minRows={8}
              maxRows={15}
              styles={{
                input: {
                  fontFamily: 'monospace',
                  fontSize: '14px',
                }
              }}
              miw={350}
              maw={600}
            />
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={editedContent}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          )}
          
          <Group justify="flex-end" mt="xs">
            {!isEditing ? (
              <Button size="xs" onClick={handleEdit}>
                Edit
              </Button>
            ) : (
              <>
                <Button size="xs" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave}>
                  Save
                </Button>
              </>
            )}
          </Group>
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
