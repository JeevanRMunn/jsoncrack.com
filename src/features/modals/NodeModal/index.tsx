import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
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
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");

  // Reset editing state when modal opens
  React.useEffect(() => {
    if (opened) {
      setIsEditing(false);
      setEditValue("");
    }
  }, [opened]);

  const handleEdit = () => {
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditValue("");
  };

  const handleSave = async () => {
    if (!nodeData?.path) {
      handleCancel();
      return;
    }

    try {
      // Parse the edited value to ensure it's valid JSON
      let parsedValue: any;
      try {
        parsedValue = JSON.parse(editValue);
      } catch {
        // If it's not valid JSON, treat it as a string value
        parsedValue = editValue;
      }

      // For single value nodes, update the value directly
      if (nodeData.text.length === 1 && !nodeData.text[0].key) {
        const { modify, applyEdits } = await import("jsonc-parser");
        const currentJson = useJson.getState().json;
        const edits = modify(currentJson, nodeData.path, parsedValue, {
          formattingOptions: { insertSpaces: true, tabSize: 2 }
        });
        const newJson = applyEdits(currentJson, edits);
        setJson(newJson);
        setContents({ contents: newJson, hasChanges: true });
      } else {
        // For object nodes, update each property
        const { modify, applyEdits } = await import("jsonc-parser");
        let currentJson = useJson.getState().json;
        
        // Update each key-value pair
        for (const [key, value] of Object.entries(parsedValue)) {
          const targetPath = [...nodeData.path, key];
          const edits = modify(currentJson, targetPath, value, {
            formattingOptions: { insertSpaces: true, tabSize: 2 }
          });
          currentJson = applyEdits(currentJson, edits);
        }
        setJson(currentJson);
        setContents({ contents: currentJson, hasChanges: true });
      }

      setIsEditing(false);
      onClose();
    } catch (error) {
      console.error("Failed to save node edit:", error);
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
            <Group gap="xs">
              {!isEditing && (
                <Button size="xs" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              {isEditing && (
                <>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          {!isEditing ? (
            <>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
            </>
          ) : (
            <>
              <Textarea
                value={editValue}
                onChange={(e) => setEditValue(e.currentTarget.value)}
                minRows={6}
                maxRows={12}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  }
                }}
                miw={350}
                maw={600}
              />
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
