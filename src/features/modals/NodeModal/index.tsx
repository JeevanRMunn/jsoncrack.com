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
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useFile from "../../../store/useFile";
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

// Helper function to update JSON at a specific path
const updateJsonAtPath = (json: string, path: NodeData["path"], newValue: any) => {
  try {
    const parsed = JSON.parse(json);

    if (!path || path.length === 0) {
      // Root level update
      return JSON.stringify(newValue, null, 2);
    }

    // Navigate to the parent and update the value
    let current = parsed;
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }

    const lastKey = path[path.length - 1];
    current[lastKey] = newValue;

    return JSON.stringify(parsed, null, 2);
  } catch (error) {
    console.error("Error updating JSON:", error);
    return json;
  }
};

// Extract editable fields from node data
const getEditableFields = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return [];

  // If it's a primitive value (no key), return single field
  if (nodeRows.length === 1 && !nodeRows[0].key) {
    return [{ key: null, value: nodeRows[0].value, type: nodeRows[0].type }];
  }

  // Filter out arrays and objects, return only editable fields
  return nodeRows.filter(row => row.type !== "array" && row.type !== "object");
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedFields, setEditedFields] = React.useState<Record<string, any>>({});
  const [displayData, setDisplayData] = React.useState<NodeData["text"] | null>(null);
  const setContents = useFile(state => state.setContents);
  const getContents = useFile(state => state.getContents);

  // Reset edit state when modal opens/closes or node changes
  React.useEffect(() => {
    setIsEditing(false);
    setEditedFields({});
    setDisplayData(null);
  }, [opened, nodeData?.id]);

  const handleEdit = () => {
    // Use displayData if available (after a recent save), otherwise use nodeData
    const currentData = displayData ?? nodeData?.text ?? [];
    const fields = getEditableFields(currentData);
    const initialValues: Record<string, any> = {};

    fields.forEach(field => {
      if (field.key) {
        initialValues[field.key] = field.value;
      } else {
        initialValues["__value__"] = field.value;
      }
    });

    setEditedFields(initialValues);
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      const fields = getEditableFields(nodeData?.text ?? []);

      // Get current JSON content and navigate to the current node's value
      const currentContents = getContents();
      const parsed = JSON.parse(currentContents);

      // Get the current value at this node's path to preserve nested structures
      let currentNodeValue: any;
      if (!nodeData?.path || nodeData.path.length === 0) {
        currentNodeValue = parsed;
      } else {
        let current = parsed;
        for (let i = 0; i < nodeData.path.length; i++) {
          current = current[nodeData.path[i]];
        }
        currentNodeValue = current;
      }

      let newValue: any;

      // If it's a single primitive value
      if (fields.length === 1 && !fields[0].key) {
        const rawValue = editedFields["__value__"];
        // Try to parse as number or boolean if applicable
        if (fields[0].type === "number") {
          newValue = Number(rawValue);
        } else if (fields[0].type === "boolean") {
          newValue = rawValue === "true" || rawValue === true;
        } else if (fields[0].type === "null") {
          newValue = null;
        } else {
          newValue = rawValue;
        }
      } else {
        // It's an object with multiple fields - preserve the existing object structure
        newValue =
          typeof currentNodeValue === "object" && currentNodeValue !== null
            ? { ...currentNodeValue }
            : {};

        // Update only the edited fields, preserving nested arrays and objects
        fields.forEach(field => {
          if (field.key) {
            const rawValue = editedFields[field.key];
            // Convert based on type
            if (field.type === "number") {
              newValue[field.key] = Number(rawValue);
            } else if (field.type === "boolean") {
              newValue[field.key] = rawValue === "true" || rawValue === true;
            } else if (field.type === "null") {
              newValue[field.key] = null;
            } else {
              newValue[field.key] = rawValue;
            }
          }
        });
      }

      // Update JSON at the node's path
      const updatedJson = updateJsonAtPath(currentContents, nodeData?.path, newValue);

      // Update the store (this will automatically update both text editor and graph)
      setContents({ contents: updatedJson, hasChanges: true });

      // Update local display data immediately for instant UI update
      const updatedNodeText =
        nodeData?.text?.map(row => {
          if (row.type !== "array" && row.type !== "object" && row.key) {
            // Update the value if it was edited
            if (editedFields.hasOwnProperty(row.key)) {
              return { ...row, value: newValue[row.key] };
            }
          }
          return row;
        }) || [];

      setDisplayData(updatedNodeText);

      // Exit edit mode
      setIsEditing(false);
    } catch (error) {
      alert("Error saving changes. Please check your input.");
      console.error("Error saving JSON:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditedFields({});
  };

  const handleFieldChange = (key: string, value: string) => {
    setEditedFields(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs">
              {isEditing ? (
                <>
                  <Button size="xs" color="red" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          {isEditing ? (
            <Stack gap="sm" miw={350} maw={600}>
              {getEditableFields(nodeData?.text ?? []).map(field => (
                <TextInput
                  key={field.key || "__value__"}
                  label={field.key || "Value"}
                  value={editedFields[field.key || "__value__"] ?? ""}
                  onChange={e => handleFieldChange(field.key || "__value__", e.target.value)}
                  size="sm"
                />
              ))}
            </Stack>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(displayData ?? nodeData?.text ?? [])}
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
