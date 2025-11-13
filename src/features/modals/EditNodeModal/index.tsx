import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const selectedNode = useGraph(state => state.selectedNode);
  const updateNodeValue = useGraph(state => state.updateNodeValue);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");

  React.useEffect(() => {
    if (selectedNode && selectedNode.text[0]) {
      setEditValue(String(selectedNode.text[0].value || ""));
    }
  }, [selectedNode, isEditing]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!selectedNode) return;

    try {
      // Update the node in the graph
      updateNodeValue(selectedNode.id, editValue);

      // Get the JSON and update it
      const currentJson = useJson.getState().json;
      const parsedJson = JSON.parse(currentJson);

      // Navigate to the node using its path
      const path = selectedNode.path || [];
      let target = parsedJson;

      // Navigate to the parent of the value we want to update
      for (let i = 0; i < path.length - 1; i++) {
        target = target[path[i]];
      }

      // Update the value at the target location
      if (path.length > 0) {
        const lastKey = path[path.length - 1];
        // Try to parse as number first, otherwise keep as string
        const newValue = isNaN(Number(editValue)) ? editValue : Number(editValue);
        target[lastKey] = newValue;
      }

      // Update JSON in store
      const newJson = JSON.stringify(parsedJson, null, 2);
      useJson.getState().setJson(newJson);
      useFile.getState().setHasChanges(true);

      setIsEditing(false);
      onClose();
    } catch (error) {
      console.error("Error saving node value:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (selectedNode) {
      setEditValue(String(selectedNode.text[0].value || ""));
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            {isEditing ? "Edit Node Value" : "Node Information"}
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        {isEditing ? (
          <Stack gap="sm">
            <div>
              <Text fz="xs" fw={500} mb="xs">
                Current Value:
              </Text>
              <TextInput
                placeholder="Enter new value"
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                autoFocus
              />
            </div>
            <Group justify="flex-end">
              <Button variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave} color="blue">
                Save
              </Button>
            </Group>
          </Stack>
        ) : (
          <Stack gap="sm">
            <div>
              <Text fz="xs" fw={500} mb="xs">
                Key:
              </Text>
              <Text fz="sm">{selectedNode?.text[0]?.key || "N/A"}</Text>
            </div>
            <div>
              <Text fz="xs" fw={500} mb="xs">
                Value:
              </Text>
              <Text fz="sm" style={{ wordBreak: "break-all" }}>
                {selectedNode?.text[0]?.value}
              </Text>
            </div>
            <div>
              <Text fz="xs" fw={500} mb="xs">
                Type:
              </Text>
              <Text fz="sm">{selectedNode?.text[0]?.type}</Text>
            </div>
            <Button fullWidth onClick={handleEdit} color="blue">
              Edit
            </Button>
          </Stack>
        )}
      </Stack>
    </Modal>
  );
};
