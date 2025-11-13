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
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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
  const setJson = useJson(state => state.setJson);

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState(() => normalizeNodeData(nodeData?.text ?? []));

  React.useEffect(() => {
    setValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
  }, [nodeData]);

  const applyEdit = (newContent: string) => {
    // Get current JSON
    let root: any;
    try {
      root = JSON.parse(useJson.getState().getJson());
    } catch (e) {
      // If current JSON is invalid, don't proceed
      console.error("Failed to parse current JSON", e);
      return;
    }

    const path = nodeData?.path ?? [];

    // helper to parse user input; fallback to string when parse fails
    const parseInput = (input: string) => {
      try {
        return JSON.parse(input);
      } catch {
        return input;
      }
    };

    if (!path || path.length === 0) {
      // replace whole document
      const parsed = parseInput(newContent);
      setJson(JSON.stringify(parsed, null, 2));
      return;
    }

    // traverse to parent
    let parent = root;
    for (let i = 0; i < path.length - 1; i++) {
      parent = parent[path[i] as any];
      if (parent === undefined) break;
    }

    const last = path[path.length - 1] as any;
    const parsed = parseInput(newContent);
    if (parent && last !== undefined) parent[last] = parsed;

    setJson(JSON.stringify(root, null, 2));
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
              {!editing ? (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              ) : (
                <Group gap={6}>
                  <Button
                    size="xs"
                    onClick={() => {
                      applyEdit(value);
                      setEditing(false);
                      onClose?.();
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setValue(normalizeNodeData(nodeData?.text ?? []));
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                </Group>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <Textarea
                minRows={6}
                value={value}
                onChange={e => setValue(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace" } }}
              />
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            )}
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
      </Stack>
    </Modal>
  );
};
