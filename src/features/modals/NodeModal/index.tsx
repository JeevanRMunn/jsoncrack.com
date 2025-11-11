import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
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
  const getJson = useJson(state => state.getJson);

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState<string>(normalizeNodeData(nodeData?.text ?? []));

  React.useEffect(() => {
    setValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
  }, [nodeData]);

  const setValueAtPath = (root: any, path: NodeData["path"] | undefined, newValue: any) => {
    if (!path || path.length === 0) return newValue;

    const copy = Array.isArray(root) ? [...root] : { ...root };
    let cur: any = copy;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (cur[seg] === undefined) cur[seg] = typeof path[i + 1] === "number" ? [] : {};
      cur = cur[seg];
    }
    const last = path[path.length - 1] as any;
    cur[last] = newValue;
    return copy;
  };

  const parseEditedValue = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    // try JSON parse
    try {
      return JSON.parse(trimmed);
    } catch (e) {
      // if it's not valid JSON, treat as string or primitive
      if (/^\d+$/.test(trimmed)) return Number(trimmed);
      if (/^(true|false)$/.test(trimmed)) return trimmed === "true";
      if (trimmed === "null") return null;
      // fallback to string (remove wrapping quotes if user added them)
      return trimmed.replace(/^"|"$/g, "");
    }
  };

  const handleSave = () => {
    try {
      const root = JSON.parse(getJson());
      const newValue = parseEditedValue(value);
      const updated = setValueAtPath(root, nodeData?.path, newValue);
      setJson(JSON.stringify(updated, null, 2));
      toast.success("Node updated");
      setEditing(false);
      onClose?.();
    } catch (err) {
      toast.error("Unable to save: invalid JSON or internal error");
    }
  };

  const handleCancel = () => {
    setValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group>
              {!editing && (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" variant="subtle" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!editing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                minRows={6}
                maxRows={12}
                value={value}
                onChange={e => setValue(e.currentTarget.value)}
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
