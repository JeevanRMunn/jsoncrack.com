import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import TextEditor from "../../editor/TextEditor";
import useFile from "../../../store/useFile";
import useConfig from "../../../store/useConfig";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) {
    const value = nodeRows[0].value;
    // check if value is a string that needs to be quoted
    if (typeof value === "string" && !value.startsWith('"')) {
      try {
        JSON.parse(value);
        return value;
      } catch (e) {
        return `"${value}"`;
      }
    }
    return `${value}`;
  }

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
  const { json, setJson } = useJson();
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState("");
  const theme = useConfig(state => (state.darkmodeEnabled ? "vs-dark" : "light"));

  useEffect(() => {
    if (nodeData) {
      setEditedContent(normalizeNodeData(nodeData.text));
    }
  }, [nodeData]);

  const handleSave = () => {
    try {
      const fullJson = JSON.parse(json);

      if (nodeData?.path && nodeData.path.length > 0) {
        let parent = fullJson;
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          parent = parent[nodeData.path[i]];
        }

        const lastSegment = nodeData.path[nodeData.path.length - 1];
        const newContent = JSON.parse(editedContent);
        const originalNode = parent[lastSegment];

        if (typeof originalNode === "object" && originalNode !== null && !Array.isArray(originalNode)) {
          parent[lastSegment] = { ...originalNode, ...newContent };
        } else {
          parent[lastSegment] = newContent;
        }

        const newJson = JSON.stringify(fullJson, null, 2);
        setJson(newJson);
        setContents({ contents: newJson });
      } else {
        const newJson = JSON.stringify(JSON.parse(editedContent), null, 2);
        setJson(newJson);
        setContents({ contents: newJson });
      }

      setEditedContent(editedContent);
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to save JSON", error);
    }
  };

  const handleCancel = () => {
    if (nodeData) {
      setEditedContent(normalizeNodeData(nodeData.text));
    }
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
            {!isEditing ? (
              <Group>
                <Button size="xs" variant="light" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
                <CloseButton onClick={onClose} />
              </Group>
            ) : (
              <CloseButton
                onClick={() => {
                  handleCancel();
                  onClose();
                }}
              />
            )}
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <TextEditor
                language="json"
                value={editedContent}
                onChange={value => setEditedContent(value ?? "")}
                height="250px"
              />
            ) : (
              <CodeHighlight
                code={editedContent}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            )}
          </ScrollArea.Autosize>
          {isEditing && (
            <Group justify="flex-end" mt="sm">
              <Button size="xs" variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button size="xs" onClick={handleSave}>
                Save
              </Button>
            </Group>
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
