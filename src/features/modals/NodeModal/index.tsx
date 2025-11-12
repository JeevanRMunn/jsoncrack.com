import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  Group,
  TextInput,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData, EdgeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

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

// Helper to set value at path in JSON object
const setValueAtPath = (obj: any, path: (string | number)[], value: any): any => {
  if (path.length === 0) return value;

  const key = path[0];
  const restPath = path.slice(1);

  if (restPath.length === 0) {
    // Check if obj is an array to preserve array structure
    if (Array.isArray(obj)) {
      const newArray = [...obj];
      newArray[Number(key)] = value;
      return newArray;
    }
    return { ...obj, [key]: value };
  }

  const nestedObj = typeof obj === "object" && obj !== null ? obj : {};
  
  if (Array.isArray(nestedObj)) {
    const newArray = [...nestedObj];
    newArray[Number(key)] = setValueAtPath(nestedObj[Number(key)] || {}, restPath, value);
    return newArray;
  }

  return {
    ...nestedObj,
    [key]: setValueAtPath(obj[key] || {}, restPath, value),
  };
};

// Helper to get keys that should NOT be editable (nested objects/arrays with child nodes)
const getNonEditableKeys = (nodeData: NodeData) => {
  const nonEditableKeys = new Set<string>();

  nodeData.text?.forEach(row => {
    if (row.to && row.to.length > 0) {
      // This field has child nodes, so it shouldn't be edited here
      nonEditableKeys.add(row.key ?? "");
    }
  });

  return nonEditableKeys;
};


export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const allNodes = useGraph(state => state.nodes);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [editFields, setEditFields] = useState<Record<string, any>>({});
  const [savedNodeId, setSavedNodeId] = useState<string | null>(null);
  const [displayNodeData, setDisplayNodeData] = useState<NodeData | null>(null);

  // Update display when nodeData changes (from Zustand selector)
  React.useEffect(() => {
    if (nodeData) {
      setDisplayNodeData(nodeData);
      // Also sync editFields with the latest node data
      const fieldsObj: Record<string, any> = {};
      nodeData.text?.forEach(row => {
        if (row.key) {
          fieldsObj[row.key] = row.value;
        }
      });
      setEditFields(fieldsObj);
    }
  }, [nodeData]);

  // Watch for updates to allNodes and refresh the selected node if it was just saved
  React.useEffect(() => {
    if (savedNodeId && allNodes.length > 0) {
      const updatedNode = allNodes.find(node => node.id === savedNodeId);
      if (updatedNode) {
        setSelectedNode(updatedNode);
        // Exit edit mode after the node is updated
        setIsEditing(false);
        setSavedNodeId(null);
      }
    }
  }, [allNodes, savedNodeId, setSelectedNode]);

  React.useEffect(() => {
    if (opened && nodeData) {
      // Convert nodeData.text array to an object for editing
      const fieldsObj: Record<string, any> = {};
      nodeData.text?.forEach(row => {
        if (row.key) {
          fieldsObj[row.key] = row.value;
        }
      });
      setEditFields(fieldsObj);
      setDisplayNodeData(nodeData);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    const fieldsObj: Record<string, any> = {};
    nodeData?.text?.forEach(row => {
      if (row.key) {
        fieldsObj[row.key] = row.value;
      }
    });
    setEditFields(fieldsObj);
    setIsEditing(true);
  };

  const handleFieldChange = (key: string, value: any) => {
    setEditFields(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = () => {
    try {
      // Get current JSON from the store
      const currentJson = useJson.getState().json;
      const currentObj = JSON.parse(currentJson);

      // Get the existing value at the node's path
      const path = nodeData?.path || [];
      let existingValue: any = currentObj;
      for (const key of path) {
        existingValue = existingValue?.[key];
      }

      // Filter out non-editable keys (nested objects/arrays)
      const nonEditableKeys = getNonEditableKeys(nodeData!);
      const editableFields: Record<string, any> = {};
      Object.entries(editFields).forEach(([key, value]) => {
        if (!nonEditableKeys.has(key)) {
          editableFields[key] = value;
        }
      });

      // Merge the edited fields with existing value (preserve other properties)
      const mergedValue = typeof existingValue === "object" && existingValue !== null
        ? { ...existingValue, ...editableFields }
        : editableFields;

      // Update the value at the node's path
      const updatedObj = setValueAtPath(currentObj, path as (string | number)[], mergedValue);

      // Store the current node ID so we can refresh it after the graph updates
      if (nodeData?.id) {
        setSavedNodeId(nodeData.id);
      }

  // Persist the updated contents but skip the debounced transform; then force immediate parse
  const newJsonString = JSON.stringify(updatedObj, null, 2);
  // Save contents but avoid the debounced update (we'll force parse immediately)
  useFile.getState().setContents({ contents: newJsonString, skipUpdate: true });
  // Immediately update the JSON store so the graph re-parses right away
  useJson.getState().setJson(newJsonString);

  // Keep edit mode active until graph/store effects pick up the change; effect will clear savedNodeId
  toast.success("Node updated successfully!");
    } catch (error) {
      toast.error("Failed to save changes");
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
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
            <>
              <Button onClick={handleEdit} variant="light" size="xs" maw={75}>
                Edit
              </Button>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(displayNodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
              
            </>
          ) : (
            <>
              <ScrollArea.Autosize mah={400} maw={600}>
                <Stack gap="sm">
                  {(() => {
                    const nonEditableKeys = getNonEditableKeys(nodeData!);
                    const editableFields = Object.entries(editFields).filter(
                      ([key]) => !nonEditableKeys.has(key)
                    );

                    if (editableFields.length === 0) {
                      return (
                        <Text fz="xs" c="dimmed">
                          No editable fields. All properties are nested objects or arrays that should be edited through their respective nodes.
                        </Text>
                      );
                    }

                    return editableFields.map(([key, value]) => (
                      <Stack key={key} gap="xs">
                        <Text fz="xs" fw={500}>
                          {key}
                        </Text>
                        <TextInput
                          value={String(value ?? "")}
                          onChange={e => handleFieldChange(key, e.currentTarget.value)}
                          placeholder={`Enter ${key}...`}
                          styles={{
                            input: {
                              fontFamily: "monospace",
                              fontSize: "12px",
                            },
                          }}
                        />
                      </Stack>
                    ));
                  })()}
                </Stack>
              </ScrollArea.Autosize>
              <Group justify="flex-end" gap="xs">
                <Button onClick={handleSave} variant="filled" size="xs"
                  style={{backgroundColor: 'green'}}
                >
                  Save
                </Button>
                <Button onClick={handleCancel} variant="default" size="xs"
                  style={{backgroundColor: 'red'}}
                >
                  Cancel
                </Button>
              </Group>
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
