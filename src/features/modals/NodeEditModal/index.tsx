import React, { useState, useCallback } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
import { useModal } from "../../../store/useModal";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

// Format node data for editing
const formatNodeContent = (nodeData: NodeData["text"]): string => {
  if (!nodeData || nodeData.length === 0) return "{}";

  // If it's a single value node (leaf node)
  if (nodeData.length === 1 && !nodeData[0].key) {
    const value = nodeData[0].value;
    return typeof value === "string" ? value : JSON.stringify(value);
  }

  // If it's an object node with multiple properties
  const obj = {};
  nodeData?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });

  return JSON.stringify(obj, null, 2);
};

export const NodeEditModal = ({ opened }: ModalProps) => {
  const selectedNode = useGraph(state => state.selectedNode);
  const updateNode = useGraph(state => state.updateNode);
  const setVisible = useModal(state => state.setVisible);

  const [editContent, setEditContent] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);

  // Initialize content when modal opens
  React.useEffect(() => {
    if (opened && selectedNode) {
      setEditContent(formatNodeContent(selectedNode.text));
    }
  }, [opened, selectedNode]);

  const handleSave = useCallback(async () => {
    if (!selectedNode) return;

    try {
      setIsSaving(true);

      // Update the node with the new content
      updateNode(selectedNode.path, editContent);

      // Close the modal
      setVisible("NodeEditModal", false);
    } catch (error) {
      console.error("Error saving node:", error);
    } finally {
      setIsSaving(false);
    }
  }, [selectedNode, editContent, updateNode, setVisible]);

  const handleCancel = useCallback(() => {
    setVisible("NodeEditModal", false);
  }, [setVisible]);

  if (!selectedNode) {
    return null;
  }

  return (
    <Modal size="lg" opened={opened} onClose={handleCancel} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            Edit Node Content
          </Text>
          <CloseButton onClick={handleCancel} />
        </Flex>

        <Stack gap="xs">
          <Text fz="xs" fw={500} c="dimmed">
            Edit the content below and click Save to apply changes
          </Text>

          <Textarea
            placeholder="Enter JSON content"
            value={editContent}
            onChange={e => setEditContent(e.currentTarget.value)}
            minRows={8}
            maxRows={15}
            styles={{
              input: {
                fontFamily: "monospace",
                fontSize: "12px",
              },
            }}
          />
        </Stack>

        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={handleCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} loading={isSaving} color="green">
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
