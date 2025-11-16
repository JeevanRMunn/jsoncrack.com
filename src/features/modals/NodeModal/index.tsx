import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { toast } from "react-hot-toast";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import { useModal } from "../../../store/useModal";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const currentJson = useJson(state => state.json);
  const setGraph = useGraph(state => state.setGraph);
  
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValues, setEditValues] = React.useState<Record<string, any>>({});
  const [originalValues, setOriginalValues] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    if (opened && nodeData) {
      const values: Record<string, any> = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object" && row.key) {
          values[row.key] = row.value;
        }
      });
      setEditValues(values);
      setOriginalValues(JSON.parse(JSON.stringify(values)));
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditValues(JSON.parse(JSON.stringify(originalValues)));
  };

  const handleSave = () => {
    try {
      const jsonObj = JSON.parse(currentJson);
      const path = nodeData?.path;

      if (!path || path.length === 0) {
        toast.error("Cannot edit root node");
        return;
      }

      // Navigate through the path to find the target object
      let current = jsonObj;
      
      // Navigate to the target object
      for (let i = 0; i < path.length; i++) {
        current = current[path[i]];
      }

      // Now 'current' is the object we want to update
      // Update all the properties
      if (typeof current === "object" && current !== null) {
        Object.entries(editValues).forEach(([key, value]) => {
          current[key] = value;
        });
      }

      // Update the stores
      const updatedJson = JSON.stringify(jsonObj, null, 2);
      setJson(updatedJson);
      setContents({ contents: updatedJson, hasChanges: true, skipUpdate: false });
      
      // Refresh the graph to reflect changes
      setTimeout(() => {
        setGraph(updatedJson);
        
        // Update the selected node to show new values in modal
        if (nodeData && typeof current === "object" && current !== null) {
          const updatedNodeData: NodeData = {
            ...nodeData,
            text: nodeData.text.map(row => {
              if (row.type !== "array" && row.type !== "object" && row.key) {
                return {
                  ...row,
                  value: editValues[row.key] ?? row.value,
                };
              }
              return row;
            }),
          };
          setSelectedNode(updatedNodeData);
        }
      }, 100);

      setIsEditing(false);
      setOriginalValues(JSON.parse(JSON.stringify(editValues)));
      toast.success("Node updated successfully");
    } catch (error) {
      console.error("Error saving changes:", error);
      toast.error("Failed to save changes");
    }
  };

  const handleValueChange = (key: string, value: string) => {
    try {
      // Try to parse as JSON if it looks like JSON
      let parsedValue: any = value;
      if (value === "true") parsedValue = true;
      else if (value === "false") parsedValue = false;
      else if (value === "null") parsedValue = null;
      else if (!isNaN(Number(value)) && value !== "") parsedValue = Number(value);
      
      setEditValues(prev => ({
        ...prev,
        [key]: parsedValue,
      }));
    } catch {
      setEditValues(prev => ({
        ...prev,
        [key]: value,
      }));
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              {isEditing ? "Edit Node" : "Content"}
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>
          
          {!isEditing && nodeData && (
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

          {isEditing && (
            <Stack gap="sm">
              {Object.entries(editValues).map(([key, value]) => (
                <div key={key}>
                  <Text fz="xs" fw={500} mb="4">
                    {key}
                  </Text>
                  {typeof value === "string" && value.length > 100 ? (
                    <Textarea
                      value={String(value)}
                      onChange={e => handleValueChange(key, e.currentTarget.value)}
                      placeholder="Enter value"
                      minRows={3}
                    />
                  ) : (
                    <TextInput
                      value={String(value)}
                      onChange={e => handleValueChange(key, e.currentTarget.value)}
                      placeholder="Enter value"
                    />
                  )}
                </div>
              ))}
            </Stack>
          )}
        </Stack>

        {!isEditing && (
          <>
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
          </>
        )}

        <Group justify="flex-end" mt="md">
          {!isEditing ? (
            <>
              <Button variant="default" onClick={onClose}>
                Close
              </Button>
              <Button onClick={handleEdit}>
                Edit
              </Button>
            </>
          ) : (
            <>
              <Button variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave} color="green">
                Save
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
};
