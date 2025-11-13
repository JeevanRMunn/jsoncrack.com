import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setContents = useFile(state => state.setContents);
  const getContents = useFile(state => state.getContents);

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#ffffff");

  // sync editable fields when node changes or modal opens
  useEffect(() => {
    if (nodeData && opened) {
      setEditName(nodeData.name || "");
      setEditColor(nodeData.color || "#ffffff");
      setIsEditing(false);
    }
  }, [nodeData, opened]);

  const handleSave = () => {
    if (nodeData && setSelectedNode && nodeData.path) {
      // 1. Get current file content
      const currentContent = getContents();
      if (!currentContent) return;

      let parsedData: any;
      try {
        parsedData = JSON.parse(currentContent);
      } catch {
        // eslint-disable-next-line no-console
        console.error("Failed to parse JSON content");
        return;
      }

      // 2. Navigate to the node using its path and update name & color
      let target = parsedData;
      for (let i = 0; i < nodeData.path.length; i++) {
        target = target[nodeData.path[i]];
      }

      // Update the target with new name and color
      if (typeof target === "object" && target !== null) {
        target.name = editName.trim();
        target.color = editColor.trim();
      }

      // 3. Save updated content back to file store
      const updatedContent = JSON.stringify(parsedData, null, 2);
      setContents({ contents: updatedContent });

      // 4. Update graph state
      const updated: NodeData = {
        ...nodeData,
        name: editName.trim(),
        color: editColor.trim(),
      };
      setSelectedNode(updated);

      setIsEditing(false);
      // eslint-disable-next-line no-console
      console.log("Node saved:", updated);
    }
  };

  const handleCancel = () => {
    // revert local edits
    if (nodeData) {
      setEditName(nodeData.name || "");
      setEditColor(nodeData.color || "#ffffff");
    }
    setIsEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            Content
          </Text>
          <Group gap="xs">
            {!isEditing && (
              <Button size="xs" onClick={() => setIsEditing(true)} color="blue">
                Edit
              </Button>
            )}
            <CloseButton onClick={onClose} />
          </Group>
        </Flex>

        {!isEditing ? (
          <>
            <Stack gap="xs">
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
          </>
        ) : (
          <>
            <TextInput
              label="name"
              placeholder="Enter node name"
              value={editName}
              onChange={e => setEditName(e.currentTarget.value)}
            />
            <TextInput
              label="color"
              placeholder="e.g. #FFFF00"
              value={editColor}
              onChange={e => setEditColor(e.currentTarget.value)}
            />
            <Group grow>
              <Button color="green" onClick={handleSave}>
                Save
              </Button>
              <Button color="red" onClick={handleCancel}>
                Cancel
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
};
