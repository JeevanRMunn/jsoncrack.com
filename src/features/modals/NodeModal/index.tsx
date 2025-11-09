import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Textarea,
  Button,
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import { set } from "lodash";

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const { json: fullJson, setJson } = useJson();
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [editedJson, setEditedJson] = useState("");
  const [error, setError] = useState<string | null>(null);

  const getNodeContent = () => {
    if (!nodeData) return null;
    if (nodeData.path.length === 0) return JSON.parse(fullJson);

    const path = nodeData.path;
    const jsonObj = JSON.parse(fullJson);
    let data = jsonObj;
    for (const segment of path) {
      data = data[segment];
    }
    return data;
  };

  useEffect(() => {
    if (opened) {
      const content = getNodeContent();
      setEditedJson(JSON.stringify(content, null, 2));
      setIsEditing(false);
      setError(null);
    }
  }, [opened, nodeData]);

  const handleSave = () => {
    try {
      const newJsonValue = JSON.parse(editedJson);
      const jsonObj = JSON.parse(fullJson);
      const path = nodeData?.path ?? [];

      if (path.length === 0) {
        setJson(JSON.stringify(newJsonValue));
      } else {
        set(jsonObj, path, newJsonValue);
        setJson(JSON.stringify(jsonObj));
      }

      onClose();
    } catch (e) {
      setError("Invalid JSON format.");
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
            <CloseButton onClick={onClose} />
          </Flex>
          {isEditing ? (
            <Stack>
              <Textarea
                value={editedJson}
                onChange={event => setEditedJson(event.currentTarget.value)}
                autosize
                minRows={5}
                maxRows={10}
                miw={350}
                maw={600}
                error={error}
              />
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave}>Save</Button>
              </Group>
            </Stack>
          ) : (
            <>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={editedJson}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setIsEditing(true)}>
                  Edit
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
