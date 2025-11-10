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
  const setJson = useJson(state => state.setJson);
  const currentJson = useJson(state => state.json);
  const setContents = useFile(state => state.setContents);
  
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedValue, setEditedValue] = React.useState("");

  // Reset editing state when modal opens/closes or node changes
  React.useEffect(() => {
    if (opened && nodeData) {
      setEditedValue(normalizeNodeData(nodeData.text ?? []));
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  };

  const handleSave = () => {
    try {
      // Parse the edited value to ensure it's valid JSON
      const parsedValue = JSON.parse(editedValue);
      
      // Get the current JSON object
      const jsonObj = JSON.parse(currentJson);
      
      // Update the JSON at the specific path
      if (nodeData?.path && nodeData.path.length > 0) {
        let current = jsonObj;
        const pathCopy = [...nodeData.path];
        const lastKey = pathCopy.pop();
        
        // Navigate to the parent object/array
        for (const key of pathCopy) {
          current = current[key];
        }
        
        // Update the value
        if (lastKey !== undefined) {
          current[lastKey] = parsedValue;
        }
      } else {
        // If no path, we're editing the root
        Object.assign(jsonObj, parsedValue);
      }
      
      const updatedJson = JSON.stringify(jsonObj, null, 2);
      
      // Update both the JSON store and the file contents
      setJson(updatedJson);
      setContents({ contents: updatedJson, skipUpdate: true });
      
      setIsEditing(false);
    } catch (error) {
      console.error("Invalid JSON:", error);
      alert("Invalid JSON format. Please check your input.");
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>Content</Text>
          <CloseButton onClick={onClose} />
        </Flex>
        <Group gap="xs" justify="flex-end" style={{ marginBottom: 20 }}>
          {isEditing ? (
            <>
              <Button size="xs" variant="default" onClick={handleCancel}>Cancel</Button>
              <Button size="xs" onClick={handleSave}>Save</Button>
            </>
          ) : (
            <Button size="xs" onClick={handleEdit}>Edit</Button>
          )}
        </Group>
        <Stack gap="sm">
          {isEditing ? (
            <Textarea
              value={editedValue}
              onChange={e => setEditedValue(e.currentTarget.value)}
              minRows={5}
              maxRows={15}
              styles={{ input: { fontFamily: "monospace", fontSize: "12px" } }}
              style={{ minWidth: 350, maxWidth: 600 }}
            />
          ) : (
            <CodeHighlight
              code={normalizeNodeData(nodeData?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
          )}
        </Stack>
        <Text fz="xs" fw={500} mt={10}>JSON Path</Text>
        <ScrollArea.Autosize maw={600} style={{ marginTop: 4 }}>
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