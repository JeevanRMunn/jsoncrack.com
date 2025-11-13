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
import toast from "react-hot-toast";
import { updateJsonByPath } from "../../../lib/utils/updateJsonByPath";
import useJson from "../../../store/useJson";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  // Edit mode state
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [editedValues, setEditedValues] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    // Reset edit mode when modal closes
    if (!opened) {
      setIsEditMode(false);
      setEditedValues({});
    }
  }, [opened]);

  const handleEditClick = () => {
    // Initialize edited values with current values
    const initialValues: Record<string, any> = {};
    nodeData?.text.forEach(row => {
      if (row.type !== "array" && row.type !== "object" && row.key) {
        const key = row.key as string;
        initialValues[key] = row.value;
      }
    });
    setEditedValues(initialValues);
    setIsEditMode(true);
  };

  const handleSaveClick = () => {
    try {
      let updatedJson = json;

      // Update each edited field
      Object.keys(editedValues).forEach(key => {
        const newValue = editedValues[key];

        // For primitive values at the root level
        if (nodeData?.path && nodeData.path.length > 0) {
          updatedJson = updateJsonByPath(
            updatedJson,
            [...(nodeData.path || []), key],
            null,
            newValue
          );
        } else {
          // Root level object
          updatedJson = updateJsonByPath(updatedJson, [key], null, newValue);
        }
      });

      // Format the JSON string with proper indentation
      const formattedJson = JSON.stringify(JSON.parse(updatedJson), null, 2);

      // Update the file contents (text editor on left) with skipUpdate: false
      // This will trigger debouncedUpdateJson which updates useJson and useGraph
      useFile.getState().setContents({ 
        contents: formattedJson, 
        skipUpdate: false,
        hasChanges: false 
      });

      // After a short delay, refresh the selected node from the updated graph
      setTimeout(() => {
        const updatedNodes = useGraph.getState().nodes;
        if (nodeData?.id) {
          const updatedNode = updatedNodes.find(node => node.id === nodeData.id);
          if (updatedNode) {
            useGraph.getState().setSelectedNode(updatedNode);
          }
        }
      }, 450); // Delay matches the debouncedUpdateJson delay
      
      setIsEditMode(false);
      setEditedValues({});
      toast.success("Node updated successfully");
    } catch (error) {
      console.error("Error saving changes:", error);
      toast.error("Failed to save changes");
    }
  };

  const handleCancelClick = () => {
    setIsEditMode(false);
    setEditedValues({});
  };

  const handleValueChange = (key: string, value: string) => {
    setEditedValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              {isEditMode ? "Edit Node" : "Content"}
            </Text>
            <Flex gap="xs" align="center">
              {isEditMode ? (
                <>
                  <Button size="xs" onClick={handleSaveClick} color="green">
                    Save
                  </Button>
                  <Button variant="default" size="xs" onClick={handleCancelClick}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={handleEditClick}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {isEditMode ? (
            <Stack gap="md" maw={600} miw={350}>
              {nodeData?.text.map(row => {
                if (row.type === "array" || row.type === "object" || !row.key) {
                  return null;
                }
                const key = row.key as string;
                return (
                  <div key={key}>
                    <Text fz="xs" fw={500} mb="xs">
                      {key}
                    </Text>
                    <TextInput
                      value={editedValues[key] ?? row.value}
                      onChange={e => handleValueChange(key, e.currentTarget.value)}
                      placeholder={`Enter ${key}`}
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
