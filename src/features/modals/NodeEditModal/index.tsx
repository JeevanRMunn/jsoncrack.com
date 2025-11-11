import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Button, Textarea, Group, Stack, Text } from "@mantine/core";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import { useModal } from "../../../store/useModal";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

export const NodeEditModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setModalVisible = useModal(state => state.setVisible);
  const [editedValue, setEditedValue] = React.useState("");

  React.useEffect(() => {
    if (nodeData?.text && nodeData.text.length > 0) {
      const obj = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object") {
          if (row.key) obj[row.key] = row.value;
        }
      });
      setEditedValue(JSON.stringify(obj, null, 2));
    }
  }, [nodeData, opened]);

  const handleSave = () => {
    try {
      // Parse the edited value as JSON
      const editedJson = JSON.parse(editedValue);

      // Get the current JSON and parse it
      const currentJson = JSON.parse(useJson.getState().json);

      // Navigate to the node using its path and update it
      if (nodeData?.path) {
        let target = currentJson;

        // Navigate to the parent using the path
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          target = target[nodeData.path[i]];
        }

        // Update the final key with the edited value
        if (nodeData.path.length > 0) {
          const lastKey = nodeData.path[nodeData.path.length - 1];
          target[lastKey] = editedJson;
        } else {
          // If no path, replace the root
          Object.assign(currentJson, editedJson);
        }
      }

      const jsonStr = JSON.stringify(currentJson, null, 2);

      // Update the left editor contents so the visualization reflects edits immediately
      useFile.getState().setContents({ contents: jsonStr, hasChanges: true, skipUpdate: true });

      // Update the JSON store (this regenerates the graph)
      useJson.getState().setJson(jsonStr);

      // After the graph is regenerated, find and select the updated node
      setTimeout(() => {
        const updatedNodes = useGraph.getState().nodes;
        const updatedNode = updatedNodes.find(n => n.id === nodeData?.id);
        if (updatedNode) {
          useGraph.getState().setSelectedNode(updatedNode);
        }
        handleClose();
      }, 0);
    } catch (error) {
      console.error("Failed to save changes:", error);
      alert("Invalid JSON format");
    }
  };

  const handleClose = () => {
    onClose();
    setModalVisible("NodeModal", true); // Reopen the NodeModal
  };

  return (
    <Modal title="Edit Node" opened={opened} onClose={handleClose} centered>
      <Stack gap="sm">
        <div>
          <Text fz="xs" fw={500} mb="xs">
            Node Content
          </Text>
          <Textarea
            value={editedValue}
            onChange={e => setEditedValue(e.target.value)}
            autosize
            minRows={5}
            placeholder="Enter JSON content"
            data-autofocus
          />
        </div>
        <Group justify="right">
          <Button variant="default" onClick={handleClose}>
            Cancel
          </Button>
          <Button color="blue" onClick={handleSave}>
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
