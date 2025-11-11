import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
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

interface EditState {
  [key: string]: string | number | null;
}

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);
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
    if (!nodeData?.path || nodeData.path.length === 0) {
      console.error("Invalid node path");
      return;
    }

    try {
      console.log("Saving changes...");
      console.log("nodeData.path:", nodeData.path);
      console.log("editState:", editState);

      const currentJson = JSON.parse(getJson());
      console.log("currentJson:", currentJson);

      // If path has only one element, it's a root-level property
      if (nodeData.path.length === 1) {
        const key = nodeData.path[0];
        if (typeof currentJson === "object" && currentJson !== null) {
          Object.entries(editState).forEach(([editKey, value]) => {
            currentJson[editKey] = value;
          });
        }
      } else {
        // Navigate to the parent of the target node
        let target = currentJson;
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          target = target[nodeData.path[i]];
        }

        console.log("target after navigation:", target);

        // Update the target node with new values
        const lastKey = nodeData.path[nodeData.path.length - 1];
        console.log("lastKey:", lastKey);

        if (lastKey !== undefined) {
          const nodeObj = target[lastKey];
          console.log("nodeObj before update:", nodeObj);

          if (typeof nodeObj === "object" && nodeObj !== null) {
            // Update each field in the edit state
            Object.entries(editState).forEach(([key, value]) => {
              nodeObj[key] = value;
            });
            console.log("nodeObj after update:", nodeObj);
          } else if (editState.value !== undefined) {
            // If nodeObj is a primitive, update it directly
            target[lastKey] = editState.value;
          }
        }
      }

      // Update JSON and graph
      const updatedJson = JSON.stringify(currentJson, null, 2);
      console.log("updatedJson:", updatedJson);
      // Use setContents to update both the file contents and the JSON visualization
      setContents({ contents: updatedJson, hasChanges: true });
      
      // Refresh the selected node with updated data by re-parsing the updated JSON
      const updatedData = JSON.parse(updatedJson);
      let updatedNode = updatedData;
      for (const pathKey of nodeData.path) {
        updatedNode = updatedNode[pathKey];
      }
      
      // Update the node text data to reflect the changes
      const updatedNodeText = nodeData.text.map(row => {
        if (row.key && editState[row.key] !== undefined) {
          return { ...row, value: editState[row.key] };
        }
        return row;
      });
      
      const updatedSelectedNode = { ...nodeData, text: updatedNodeText };
      setSelectedNode(updatedSelectedNode);
      
      setIsEditing(false);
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
