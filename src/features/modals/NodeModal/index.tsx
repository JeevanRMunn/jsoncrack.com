import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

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
  const json = useJson(state => state.json);
  const setContents = useFile(state => state.setContents);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const nodes = useGraph(state => state.nodes);
  
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState("");
  const [error, setError] = React.useState("");

  const normalizedData = normalizeNodeData(nodeData?.text ?? []);

  React.useEffect(() => {
    if (opened) {
      setIsEditMode(false);
      setEditedContent(normalizedData);
      setError("");
    }
  }, [opened, normalizedData]);

  const handleEdit = () => {
    setIsEditMode(true);
    setEditedContent(normalizedData);
    setError("");
  };

  const handleCancel = () => {
    setIsEditMode(false);
    setEditedContent(normalizedData);
    setError("");
  };

  const handleSave = async () => {
    try {
      // Validate JSON
      const parsedEdit = JSON.parse(editedContent);
      
      // Parse the current full JSON
      const fullJson = JSON.parse(json);
      
      // Update the value at the path
      if (nodeData?.path && nodeData.path.length > 0) {
        let current = fullJson;
        const path = nodeData.path;
        
        // Navigate to the parent of the target
        for (let i = 0; i < path.length - 1; i++) {
          current = current[path[i]];
        }
        
        // Get the current value at this path
        const lastKey = path[path.length - 1];
        const currentValue = current[lastKey];
        
        // If the current value is an object or array with children, preserve them
        if (typeof currentValue === 'object' && currentValue !== null) {
          if (Array.isArray(currentValue) && Array.isArray(parsedEdit)) {
            // For arrays, only update if the parsed edit is also an array
            // Preserve existing array elements that weren't edited
            current[lastKey] = parsedEdit;
          } else if (!Array.isArray(currentValue) && typeof parsedEdit === 'object' && !Array.isArray(parsedEdit)) {
            // For objects, merge the edited primitive values with existing children
            // This preserves nested objects/arrays while updating primitive fields
            const merged = { ...currentValue };
            Object.keys(parsedEdit).forEach(key => {
              // Only update if the value in parsedEdit is not an object/array
              // or if the key doesn't exist in the original
              if (!(key in currentValue) || 
                  typeof parsedEdit[key] !== 'object' || 
                  parsedEdit[key] === null) {
                merged[key] = parsedEdit[key];
              }
              // If it's an object/array in both, keep the original to preserve children
            });
            current[lastKey] = merged;
          } else {
            // Type mismatch - replace entirely (e.g., changing object to primitive)
            current[lastKey] = parsedEdit;
          }
        } else {
          // Current value is a primitive - replace it directly
          current[lastKey] = parsedEdit;
        }
      } else {
        // If no path, we're editing the root
        Object.assign(fullJson, parsedEdit);
      }
      
      // Update the content in the store - this will update both the text editor and graph
      const updatedJsonString = JSON.stringify(fullJson, null, 2);
      setContents({ contents: updatedJsonString, hasChanges: false });
      
      // Wait for the debounced graph update to complete, then refresh the selected node
      setTimeout(() => {
        const updatedNodes = useGraph.getState().nodes;
        if (nodeData?.id) {
          const updatedNode = updatedNodes.find(node => node.id === nodeData.id);
          if (updatedNode) {
            setSelectedNode(updatedNode);
          }
        }
      }, 500);
      
      setIsEditMode(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON");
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
            <Flex gap="xs">
              {!isEditMode && (
                <Button size="xs" variant="light" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          {isEditMode ? (
            <>
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.currentTarget.value)}
                minRows={10}
                maxRows={15}
                autosize
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  },
                }}
              />
              {error && (
                <Text c="red" fz="xs">
                  {error}
                </Text>
              )}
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
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizedData}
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
