import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData, NodeRow } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

// Helper to normalize node data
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

// Helper to get JSON path
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

interface EditState {
  [key: string]: string | number | null;
}

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editState, setEditState] = React.useState<EditState>({});

  React.useEffect(() => {
    if (opened && nodeData?.text) {
      const initialState: EditState = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object") {
          if (row.key) {
            initialState[row.key] = row.value;
          }
        }
      });
      setEditState(initialState);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleInputChange = (key: string, value: string | number | null) => {
    setEditState(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = () => {
    if (!nodeData?.path) return;

    try {
      const currentJson = JSON.parse(getJson());
      let target = currentJson;

      // Navigate to the parent of the target node
      for (let i = 0; i < nodeData.path.length - 1; i++) {
        target = target[nodeData.path[i]];
      }

      // Update the target node with new values
      const lastKey = nodeData.path[nodeData.path.length - 1];
      if (lastKey !== undefined) {
        const nodeObj = target[lastKey];
        if (typeof nodeObj === "object" && nodeObj !== null) {
          // Update each field in the edit state
          Object.entries(editState).forEach(([key, value]) => {
            nodeObj[key] = value;
          });
        }
      }

      // Update JSON and graph
      const updatedJson = JSON.stringify(currentJson, null, 2);
      setJson(updatedJson);
      setIsEditing(false);
      onClose();
    } catch (error) {
      console.error("Error saving changes:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset edit state to original
    if (nodeData?.text) {
      const initialState: EditState = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object") {
          if (row.key) {
            initialState[row.key] = row.value;
          }
        }
      });
      setEditState(initialState);
    }
    onClose();
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Node Information
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>

          {!isEditing ? (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          ) : (
            <Stack gap="md" maw={600} miw={350}>
              {nodeData?.text
                ?.filter(row => row.type !== "array" && row.type !== "object")
                .map((row, idx) => (
                  <div key={idx}>
                    {row.key && (
                      <TextInput
                        label={row.key}
                        value={String(editState[row.key] ?? "")}
                        onChange={e => handleInputChange(row.key!, e.currentTarget.value)}
                        placeholder={`Enter ${row.key}`}
                      />
                    )}
                  </div>
                ))}
            </Stack>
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

        {/* Action Buttons */}
        <Group justify="flex-end" gap="xs">
          {!isEditing ? (
            <Button onClick={handleEditClick} variant="filled" size="xs">
              Edit
            </Button>
          ) : (
            <>
              <Button onClick={handleCancel} variant="light" size="xs">
                Cancel
              </Button>
              <Button onClick={handleSave} variant="filled" size="xs" color="green">
                Save
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
};
