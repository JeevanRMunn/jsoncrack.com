import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return {};
  
  const obj: Record<string, any> = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return obj;
};

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Update value at the given path in a JSON object
const updateJsonAtPath = (json: any, path: (string | number)[], value: any): any => {
  if (!path || path.length === 0) return value;

  const result = JSON.parse(JSON.stringify(json));
  let current = result;

  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!(key in current)) {
      current[key] = typeof path[i + 1] === "number" ? [] : {};
    }
    current = current[key];
  }

  const lastKey = path[path.length - 1];
  current[lastKey] = value;

  return result;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  //Loads change 1 second after save button is clicked
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const nodes = useGraph(state => state.nodes);
  const [isEditing, setIsEditing] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [shouldRefreshNode, setShouldRefreshNode] = useState(false);
  const setContents = useFile(state => state.setContents);
  const contents = useFile(state => state.contents);

  const normalizedData = normalizeNodeData(nodeData?.text ?? []);

  // Refresh the selected node when nodes update and shouldRefreshNode is true
  React.useEffect(() => {
    if (shouldRefreshNode && nodeData?.id) {
      const updatedNode = nodes.find(n => n.id === nodeData.id);
      if (updatedNode && JSON.stringify(updatedNode) !== JSON.stringify(nodeData)) {
        setSelectedNode(updatedNode);
        setShouldRefreshNode(false);
      }
    }
  }, [nodes, shouldRefreshNode, nodeData, setSelectedNode]);

  // Initialize edited values from normalized data when entering edit mode
  const handleEditClick = () => {
    const initial: Record<string, string> = {};
    Object.entries(normalizedData).forEach(([key, value]) => {
      initial[key] = String(value);
    });
    setEditedValues(initial);
    setIsEditing(true);
  };

  const handleInputChange = (key: string, value: string) => {
    setEditedValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSaveAll = async () => {
    try {
      const currentJson = JSON.parse(contents);
      let updatedJson = currentJson;

      // Update each edited field
      for (const [key, value] of Object.entries(editedValues)) {
        let parsedValue: any = value;
        
        // Try to parse as JSON if it looks like JSON
        if ((value.startsWith("{") || value.startsWith("[")) && value.trim()) {
          parsedValue = JSON.parse(value);
        } else if (value === "true") {
          parsedValue = true;
        } else if (value === "false") {
          parsedValue = false;
        } else if (value === "null") {
          parsedValue = null;
        } else if (!isNaN(Number(value)) && value !== "") {
          parsedValue = Number(value);
        }

        const newPath = [...(nodeData?.path ?? []), key];
        updatedJson = updateJsonAtPath(updatedJson, newPath, parsedValue);
      }

      const updatedContents = JSON.stringify(updatedJson, null, 2);
      setContents({ contents: updatedContents });
      
      // Flag to refresh the selected node when nodes array updates
      setShouldRefreshNode(true);
      
      setIsEditing(false);
      setEditedValues({});
      toast.success("All fields updated successfully!");
    } catch (error) {
      toast.error("Invalid value format");
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedValues({});
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {isEditing && (
                <>
                  <Button onClick={handleSaveAll} variant="filled" size="xs" color="green">
                    Save
                  </Button>
                  <Button onClick={handleCancelEdit} variant="filled" size="xs" color="red">
                    Cancel
                  </Button>
                </>
              )}
              {!isEditing && (
                <Button onClick={handleEditClick} variant="filled" size="xs" color="blue">
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Stack gap="sm">
                {Object.entries(normalizedData).map(([key, value]) => (
                  <TextInput
                    key={key}
                    label={key}
                    value={editedValues[key] ?? String(value)}
                    onChange={e => handleInputChange(key, e.currentTarget.value)}
                    placeholder="Enter value"
                    size="xs"
                  />
                ))}
              </Stack>
            ) : (
              <CodeHighlight
                code={JSON.stringify(normalizedData, null, 2)}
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
      </Stack>
    </Modal>
  );
};
