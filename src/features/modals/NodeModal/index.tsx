import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  TextInput,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useJson from "../../../store/useJson";
import type { NodeData, NodeRow } from "../../../types/graph";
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
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedRows, setEditedRows] = React.useState<NodeRow[]>([]);
  const json = useJson(state => state.json);

  React.useEffect(() => {
    if (nodeData?.text) {
      setEditedRows([...nodeData.text]);
    }
  }, [nodeData, isEditing]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleRowChange = (index: number, newValue: string) => {
    setEditedRows(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], value: newValue };
      return updated;
    });
  };

  const handleSave = () => {
    if (!nodeData || !nodeData.path) return;

    try {
      const currentJson = JSON.parse(json);
      let target = currentJson;

      // Navigate to the target node
      if (nodeData.path.length > 0) {
        for (let i = 0; i < nodeData.path.length; i++) {
          target = target[nodeData.path[i]];
        }

        // Rebuild the object, preserving the original structure
        const updatedObject = { ...target };
        
        editedRows.forEach((row, index) => {
          if (row.type !== "array" && row.type !== "object") {
            const key = row.key || "value";
            // Try to parse as JSON first, if it fails, keep as string
            try {
              updatedObject[key] = JSON.parse(String(row.value));
            } catch {
              updatedObject[key] = row.value;
            }
          }
        });

        // Replace the target with the updated object
        let parent = currentJson;
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          parent = parent[nodeData.path[i]];
        }
        const lastKey = nodeData.path[nodeData.path.length - 1];
        parent[lastKey] = updatedObject;
      }

      useJson.getState().setJson(JSON.stringify(currentJson));
      
      // After the JSON is updated, find and select the updated node
      setTimeout(() => {
        const updatedNodes = useGraph.getState().nodes;
        const updatedNode = updatedNodes.find(node => node.id === nodeData.id);
        if (updatedNode) {
          useGraph.getState().setSelectedNode(updatedNode);
        }
      }, 50);
      
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving node data:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (nodeData?.text) {
      setEditedRows([...nodeData.text]);
    }
  };

  // Only show editable fields for "name" and "color" keys
  const editableKeys = ["name", "color"];
  const editableRows = editedRows.filter(
    row => row.key && editableKeys.includes(row.key) && row.type !== "array" && row.type !== "object"
  );

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs">
              {isEditing ? (
                <>
                  <Button size="xs" variant="filled" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button size="xs" variant="default" onClick={handleEdit}>
                    Edit
                  </Button>
                  <CloseButton onClick={onClose} />
                </>
              )}
            </Flex>
          </Flex>
          {isEditing ? (
            <Stack gap="sm" style={{ maxHeight: 250, overflowY: "auto" }}>
              {editableRows.map((row, index) => {
                const originalIndex = editedRows.indexOf(row);
                return (
                  <div key={`${nodeData?.id}-${originalIndex}`}>
                    <TextInput
                      label={row.key ? `${row.key[0].toUpperCase()}${row.key.slice(1)}` : "Value"}
                      value={String(row.value || "")}
                      onChange={e => handleRowChange(originalIndex, e.currentTarget.value)}
                      size="xs"
                    />
                  </div>
                );
              })}
            </Stack>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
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
