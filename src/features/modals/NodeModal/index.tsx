import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { Editor } from "@monaco-editor/react";
import { toast } from "react-hot-toast";
import useConfig from "../../../store/useConfig";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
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
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const darkmodeEnabled = useConfig(state => state.darkmodeEnabled);
  
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedValue, setEditedValue] = React.useState("");
  const [originalNodeData, setOriginalNodeData] = React.useState("");

  React.useEffect(() => {
    if (opened && nodeData) {
      const normalizedData = normalizeNodeData(nodeData.text);
      setOriginalNodeData(normalizedData);
      setEditedValue(normalizedData);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      // Validate JSON
      const parsedEditedValue = JSON.parse(editedValue);
      
      // Get current JSON and update the specific node
      const currentJson = JSON.parse(getJson());
      const updatedJson = updateJsonAtPath(currentJson, nodeData?.path, parsedEditedValue);
      
      // Update both the JSON store and the editor contents
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);
      setJson(updatedJsonString);
      setContents({ contents: updatedJsonString });
      
      setIsEditing(false);
      setOriginalNodeData(editedValue);
      toast.success("Changes saved successfully!");
    } catch (error) {
      toast.error("Invalid JSON format. Please check your syntax.");
    }
  };

  const handleCancel = () => {
    setEditedValue(originalNodeData);
    setIsEditing(false);
  };

  const updateJsonAtPath = (json: any, path: NodeData["path"], newValue: any): any => {
    if (!path || path.length === 0) {
      return newValue;
    }

    const result = JSON.parse(JSON.stringify(json)); // Deep clone
    let current = result;
    
    // Navigate to the parent of the target
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }
    
    // Update the final key
    const lastKey = path[path.length - 1];
    if (typeof newValue === "object" && newValue !== null && !Array.isArray(newValue)) {
      // If updating with an object, merge the properties
      Object.assign(current[lastKey], newValue);
    } else {
      current[lastKey] = newValue;
    }
    
    return result;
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
          
          {isEditing ? (
            <Stack gap="xs">
              <Editor
                height="200px"
                width="500px"
                language="json"
                theme={darkmodeEnabled ? "vs-dark" : "light"}
                value={editedValue}
                onChange={value => setEditedValue(value || "")}
                options={{
                  minimap: { enabled: false },
                  formatOnPaste: true,
                  formatOnType: true,
                  tabSize: 2,
                }}
              />
              <Group gap="xs" justify="flex-end">
                <Button size="xs" variant="outline" color="gray" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="xs" color="blue" onClick={handleSave}>
                  Save
                </Button>
              </Group>
            </Stack>
          ) : (
            <Stack gap="xs">
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={originalNodeData}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
              <Group gap="xs" justify="flex-end">
                <Button size="xs" color="blue" onClick={handleEdit}>
                  Edit
                </Button>
              </Group>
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
      </Stack>
    </Modal>
  );
};
