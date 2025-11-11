import React, { useState, useCallback } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData, NodeRow } from "../../../types/graph";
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

// Update JSON at given path
const updateJsonAtPath = (json: any, path: (string | number)[], newValue: any): any => {
  if (!path || path.length === 0) return newValue;

  const result = JSON.parse(JSON.stringify(json)); // Deep clone
  let current = result;

  for (let i = 0; i < path.length - 1; i++) {
    current = current[path[i]];
    if (current === undefined) return json; // Invalid path
  }

  current[path[path.length - 1]] = newValue;
  return result;
};

// Parse edited JSON text back to NodeRows format
const parseEditedText = (text: string, originalRows: NodeRow[]): NodeRow[] => {
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      const newRows: NodeRow[] = [];
      Object.entries(parsed).forEach(([key, value]) => {
        newRows.push({
          key,
          value: String(value),
          type: Array.isArray(value) ? "array" : typeof value === "object" ? "object" : "string",
        });
      });
      return newRows;
    } else {
      // Single value
      return [{ key: null, value: String(parsed), type: "string" }];
    }
  } catch {
    return originalRows;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setGraph = useGraph(state => state.setGraph);
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);

  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState("");

  const handleEditClick = useCallback(() => {
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  }, [nodeData?.text]);

  const handleSaveClick = useCallback(() => {
    if (!nodeData) return;

    try {
      // Parse the edited content
      const parsedData = JSON.parse(editedContent);

      // Update the JSON at the node's path
      const currentJson = JSON.parse(getJson());
      const updatedJson = updateJsonAtPath(currentJson, nodeData.path ?? [], parsedData);
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);

      // Update the file store (left side editor)
      setContents({ contents: updatedJsonString, hasChanges: true });

      // Update the JSON store (triggers graph update)
      setJson(updatedJsonString);

      // Parse the new rows from edited content
      const newRows = parseEditedText(editedContent, nodeData.text);

      // Update selected node
      const updatedNodeData = { ...nodeData, text: newRows };
      setSelectedNode(updatedNodeData);

      setIsEditing(false);
      toast.success("Node updated successfully!");
    } catch (error) {
      toast.error("Invalid JSON format");
    }
  }, [editedContent, nodeData, getJson, setJson, setContents, setSelectedNode]);

  const handleCancelClick = useCallback(() => {
    setEditedContent("");
    setIsEditing(false);
  }, []);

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
                placeholder="Edit JSON content..."
                value={editedContent}
                onChange={e => setEditedContent(e.currentTarget.value)}
                minRows={4}
                maxRows={12}
                miw={350}
                maw={600}
                styles={{ input: { fontFamily: "monospace" } }}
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

        <Group justify="flex-end" mt="md">
          {isEditing ? (
            <>
              <Button variant="light" onClick={handleCancelClick}>
                Cancel
              </Button>
              <Button onClick={handleSaveClick}>
                Save
              </Button>
            </>
          ) : (
            <Button onClick={handleEditClick}>
              Edit
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
};
