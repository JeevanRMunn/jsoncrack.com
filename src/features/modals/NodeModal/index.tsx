import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { parse } from "jsonc-parser";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editedText, setEditedText] = React.useState("");

  React.useEffect(() => {
    setIsEditing(false);
    setEditedText(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData]);

  // update parsed JSON at given jsonc-parser path
  const updateJsonAtPath = (originalJson: string, path: NodeData["path"] | undefined, newValue: any) => {
    try {
      const parsed = parse(originalJson);

      if (!path || path.length === 0) {
        // replace root
        return JSON.stringify(newValue, null, 2);
      }

      let target: any = parsed;
      for (let i = 0; i < path.length - 1; i++) {
        const seg = path[i] as any;
        if (typeof seg === "number") {
          target = target[seg];
        } else {
          target = target[seg];
        }
        if (typeof target === "undefined") throw new Error("Invalid path");
      }

      const last = path[path.length - 1] as any;
      if (typeof last === "number") {
        target[last] = newValue;
      } else {
        target[last] = newValue;
      }

      return JSON.stringify(parsed, null, 2);
    } catch (e) {
      throw e;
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
            <Group gap={8}>
              {!isEditing && (
                <Button size="xs" variant="light" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          {!isEditing && (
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
            <>
              <Textarea
                minRows={6}
                maxRows={12}
                value={editedText}
                onChange={e => setEditedText(e.currentTarget.value)}
              />
              <Group gap="xs">
                <Button
                  size="xs"
                  onClick={() => {
                    try {
                      // parse editedText - it might be a primitive or an object
                      let newValue: any;
                      try {
                        newValue = JSON.parse(editedText);
                      } catch (err) {
                        // if not valid JSON, treat as string/number/null
                        const trimmed = editedText.trim();
                        if (trimmed === "null") newValue = null;
                        else if (trimmed === "true") newValue = true;
                        else if (trimmed === "false") newValue = false;
                        else if (!Number.isNaN(Number(trimmed))) newValue = Number(trimmed);
                        else newValue = editedText;
                      }

                      const newJson = updateJsonAtPath(useJson.getState().getJson(), nodeData?.path, newValue);
                      setJson(newJson);
                      setIsEditing(false);
                      onClose?.();
                    } catch (err) {
                      // keep editing if error
                      // eslint-disable-next-line no-console
                      console.error(err);
                      // optionally, display error to user - omitted for now
                    }
                  }}
                >
                  Save
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    setEditedText(normalizeNodeData(nodeData?.text ?? []));
                  }}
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
