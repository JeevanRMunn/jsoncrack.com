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
  Group,
  Textarea,
  Alert,
} from "@mantine/core";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>("");
  const [error, setError] = React.useState<string>("");

  React.useEffect(() => {
    if (opened && nodeData) {
      setIsEditing(false);
      setError("");
      const currentValue = buildEditableValue(nodeData);
      setEditValue(currentValue);
    }
  }, [opened, nodeData]);

  const buildEditableValue = (nodeData: any): string => {
    if (!nodeData.text || nodeData.text.length === 0) return "";
    if (nodeData.text.length === 1 && !nodeData.text[0].key) return String(nodeData.text[0].value);

    const obj: Record<string, any> = {};
    nodeData.text.forEach((row: any) => {
      if (row.type !== "array" && row.type !== "object") {
        if (row.key) {
          obj[row.key] = tryParseValue(row.value);
        }
      }
    });
    return JSON.stringify(obj, null, 2);
  };

  const tryParseValue = (value: any): any => {
    if (value === null || value === undefined) return value;
    if (value === "true") return true;
    if (value === "false") return false;
    const num = Number(value);
    if (!isNaN(num)) return num;
    return value;
  };

  const handleSave = () => {
    try {
      setError("");

      // Parse the edited value
      let newValue: any;
      try {
        newValue = JSON.parse(editValue);
      } catch {
        newValue = editValue; // If not JSON, treat as string
      }

      if (!nodeData?.path) {
        setError("Unable to determine node path");
        return;
      }

      // Update the JSON by navigating to the path and replacing the value
      const parsedJson = JSON.parse(json);
      const updatedJson = updateJsonAtPath(parsedJson, nodeData.path, newValue);
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);

      // Update both the file contents (left editor) and the JSON state
      setContents({ contents: updatedJsonString, hasChanges: true });

      setIsEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "An error occurred while saving");
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError("");
    const currentValue = buildEditableValue(nodeData);
    setEditValue(currentValue);
  };

  const updateJsonAtPath = (obj: any, path: any[], newValue: any): any => {
    if (!path || path.length === 0) return newValue;

    const clonedObj = JSON.parse(JSON.stringify(obj));
    let current = clonedObj;

    // Navigate to the parent of the target
    for (let i = 0; i < path.length - 1; i++) {
      current = current[path[i]];
    }

    // Update the target value
    current[path[path.length - 1]] = newValue;
    return clonedObj;
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        {error && (
          <Alert title="Error" color="red">
            {error}
          </Alert>
        )}
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              {isEditing ? "Edit Value" : "Content"}
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>

          {isEditing ? (
            <Textarea
              placeholder="Enter JSON or text value"
              value={editValue}
              onChange={e => setEditValue(e.currentTarget.value)}
              minRows={6}
              styles={{
                input: {
                  fontFamily: "monospace",
                  fontSize: "12px",
                },
              }}
            />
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

        <Group justify="flex-end" gap="xs">
          {isEditing ? (
            <>
              <Button variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave}>
                Save
              </Button>
            </>
          ) : (
            <>
              <Button variant="default" onClick={onClose}>
                Close
              </Button>
              <Button onClick={() => setIsEditing(true)}>
                Edit
              </Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
};
