import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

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
  const [editedData, setEditedData] = useState<Record<string, string>>({});

  // Initialize edited data when entering edit mode
  const handleEdit = () => {
    const obj: Record<string, string> = {};
    nodeData?.text?.forEach(row => {
      if (row.type !== "array" && row.type !== "object" && row.key) {
        obj[row.key] = row.value || "";
      }
    });
    setEditedData(obj);
    setIsEditing(true);
  };

  const handleSave = () => {
    // Update the node data with edited values
    if (nodeData?.text) {
      nodeData.text.forEach(row => {
        if (row.key && editedData[row.key] !== undefined) {
          row.value = editedData[row.key];
        }
      });
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedData({});
    setIsEditing(false);
  };

  const handleInputChange = (key: string, value: string) => {
    setEditedData(prev => ({ ...prev, [key]: value }));
  };

  // Get editable fields (primitive values only)
  const editableFields = nodeData?.text?.filter(
    row => row.type !== "array" && row.type !== "object" && row.key
  ) || [];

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
            <Stack gap="sm">
              {editableFields.map((row, index) => (
                <TextInput
                  key={index}
                  label={row.key}
                  value={editedData[row.key] || ""}
                  onChange={(e) => handleInputChange(row.key, e.target.value)}
                />
              ))}
              <Group gap="sm">
                <Button color="green" onClick={handleSave}>
                  Save
                </Button>
                <Button color="red" onClick={handleCancel}>
                  Cancel
                </Button>
              </Group>
            </Stack>
          ) : (
            <>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
              <Button onClick={handleEdit} fullWidth>
                Edit
              </Button>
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