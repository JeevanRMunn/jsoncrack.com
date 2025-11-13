import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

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
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const { setJson } = useJson(); // Extract setJson from useJson
  const { setContents } = useFile(); // Extract setContents from useFile

  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(() => normalizeNodeData(nodeData?.text ?? []));

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = () => {
    if (!nodeData) return;
  
    try {
      // Parse the edited content to ensure it's valid JSON
      const parsedContent = JSON.parse(editedContent);
  
      // Get the current JSON object from the store
      const currentJson = JSON.parse(useJson.getState().getJson());
  
      // Update the JSON object at the correct path
      const path = nodeData.path ?? [];
      let updatedJson = { ...currentJson };
  
      if (path.length === 0) {
        // If no path, update the root
        updatedJson = parsedContent;
      } else {
        // Update the JSON object at the specified path
        const updateAtPath = (obj: any, path: (string | number)[], value: any) => {
          const lastKey = path.pop();
          const target = path.reduce((acc, key) => (acc[key] = acc[key] || {}), obj);
          if (lastKey !== undefined) target[lastKey] = value;
        };
        updateAtPath(updatedJson, [...path], parsedContent);
      }
  
      // Update the JSON store
      setJson(JSON.stringify(updatedJson, null, 2));
  
      // Update the file contents
      setContents({ contents: JSON.stringify(updatedJson, null, 2), hasChanges: true });
  
      // Exit editing mode and close the modal
      setIsEditing(false);
      onClose();
    } catch (error) {
      // Handle invalid JSON input
      console.error("Invalid JSON:", error);
      alert("The JSON input is invalid. Please fix it and try again.");
    }
  };

  const handleCancel = () => {
    setEditedContent(normalizeNodeData(nodeData?.text ?? [])); // Reset to original content
    setIsEditing(false);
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
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                autosize
                minRows={4}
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
        <Flex justify="flex-end" gap="sm">
          {isEditing ? (
            <>
              <Button size="xs" variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button size="xs" onClick={handleSave}>
                Save
              </Button>
            </>
          ) : (
            <Button size="xs" onClick={handleEdit}>
              Edit
            </Button>
          )}
        </Flex>
      </Stack>
    </Modal>
  );
};