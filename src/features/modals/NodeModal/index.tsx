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
  Textarea,
  Group,
  Alert,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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
  const updateNodeValue = useGraph(state => state.updateNodeValue);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editJson, setEditJson] = React.useState("");
  const [editError, setEditError] = React.useState<string | null>(null);

  // Initialize edit value when modal opens or when selected node changes
  React.useEffect(() => {
    if (opened && nodeData) {
      const nodeJson = normalizeNodeData(nodeData.text ?? []);
      setEditJson(nodeJson);
      setEditError(null);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
    setEditError(null);
  };

  const handleSave = async () => {
    if (!nodeData) return;

    try {
      // Validate the JSON
      let parsedEditJson: any;
      try {
        parsedEditJson = JSON.parse(editJson);
      } catch (e) {
        setEditError("Invalid JSON format");
        return;
      }

      // Get the full JSON from useFile (the source of truth for the text editor)
      const currentContents = useFile.getState().getContents();
      const fullParsedJson = JSON.parse(currentContents);

      // Navigate to the node using its path
      const path = nodeData.path || [];
      let target = fullParsedJson;

      // Navigate to the parent of the value we want to update
      for (let i = 0; i < path.length - 1; i++) {
        target = target[path[i]];
      }

      // Get the original node value to preserve nested structures
      let originalNodeValue: any = null;
      if (path.length > 0) {
        const lastKey = path[path.length - 1];
        originalNodeValue = target[lastKey];
      } else if (path.length === 0) {
        originalNodeValue = fullParsedJson;
      }

      // Merge: keep nested structures but update leaf properties
      let mergedValue = { ...originalNodeValue };

      // If the parsed edit json is an object, merge it with the original
      if (parsedEditJson && typeof parsedEditJson === "object" && !Array.isArray(parsedEditJson)) {
        // Update only the properties that were in the normalized view (non-object, non-array)
        Object.keys(parsedEditJson).forEach(key => {
          mergedValue[key] = parsedEditJson[key];
        });
      } else {
        // If it's a primitive value, replace the entire node
        mergedValue = parsedEditJson;
      }

      // Update the node with the merged value
      if (path.length > 0) {
        const lastKey = path[path.length - 1];
        target[lastKey] = mergedValue;
      } else if (path.length === 0) {
        // Root level - update properties while preserving nested structures
        if (mergedValue && typeof mergedValue === "object" && !Array.isArray(mergedValue)) {
          Object.keys(mergedValue).forEach(key => {
            fullParsedJson[key] = mergedValue[key];
          });
        } else {
          // If trying to set root to non-object, just replace
          Object.keys(fullParsedJson).forEach(key => delete fullParsedJson[key]);
          Object.assign(fullParsedJson, mergedValue);
        }
      }

      // Update file contents - this will trigger graph update and text editor update
      const newJson = JSON.stringify(fullParsedJson, null, 2);
      useFile.getState().setContents({ contents: newJson, hasChanges: true });

      setIsEditing(false);
      onClose();
    } catch (error) {
      console.error("Error saving node value:", error);
      setEditError("Error saving changes");
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (nodeData) {
      setEditJson(normalizeNodeData(nodeData.text ?? []));
    }
    setEditError(null);
  };

  // Only allow editing if it's a leaf node (not an array or object)
  const isLeafNode =
    nodeData && nodeData.text[0]?.type !== "array" && nodeData.text[0]?.type !== "object";

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            {isEditing ? "Edit Node" : "Node Information"}
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        {isEditing ? (
          <Stack gap="sm">
            <div>
              <Text fz="xs" fw={500} mb="xs">
                JSON Content:
              </Text>
              <Textarea
                placeholder="Enter JSON"
                value={editJson}
                onChange={e => {
                  setEditJson(e.currentTarget.value);
                  setEditError(null);
                }}
                autoFocus
                minRows={6}
                maxRows={15}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  },
                }}
              />
            </div>
            {editError && (
              <Alert color="red" title="Error">
                {editError}
              </Alert>
            )}
            <Group justify="flex-end">
              <Button variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave} color="blue">
                Save
              </Button>
            </Group>
          </Stack>
        ) : (
          <Stack gap="sm">
            <Stack gap="xs">
              <Text fz="xs" fw={500}>
                Content
              </Text>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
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
            {isLeafNode && (
              <Button fullWidth onClick={handleEdit} color="blue">
                Edit
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Modal>
  );
};
