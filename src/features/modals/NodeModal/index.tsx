import React, { useMemo, useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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
  const jsonState = useJson(state => ({ getJson: state.getJson, setJson: state.setJson }));

  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<NodeData["text"]>([]);

  useEffect(() => {
    setRows(nodeData?.text ?? []);
    setEditing(false);
  }, [nodeData, opened]);

  const normalizeNodeDataText = useMemo(() => normalizeNodeData(nodeData?.text ?? []), [nodeData]);

  const onChangeRow = (index: number, key: keyof NodeData["text"][number], value: any) => {
    setRows(prev => {
      const next = prev.map(r => ({ ...r }));
      next[index] = { ...next[index], [key]: value } as any;
      return next;
    });
  };

  const buildNodeValue = (nodeRows: NodeData["text"]) => {
    if (!nodeRows || nodeRows.length === 0) return null;
    if (nodeRows.length === 1 && !nodeRows[0].key) {
      const raw = nodeRows[0].value as any;
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw);
        } catch {
          return raw;
        }
      }
      return raw;
    }

    const obj: Record<string, any> = {};
    nodeRows.forEach(row => {
      if (row.key) {
        let v: any = row.value;
        if (typeof v === "string") {
          try {
            v = JSON.parse(v);
          } catch {
            // keep string
          }
        }
        obj[row.key] = v;
      }
    });
    return obj;
  };

  const setAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) return value;
    let cur: any = root;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof seg === "number") {
        if (!Array.isArray(cur[seg])) cur[seg] = cur[seg] ?? {};
        cur = cur[seg];
      } else {
        if (cur[seg] === undefined || cur[seg] === null) cur[seg] = {};
        cur = cur[seg];
      }
    }
    const last = path[path.length - 1] as any;
    if (typeof last === "number") {
      if (!Array.isArray(cur)) cur = [];
      cur[last] = value;
    } else {
      cur[last] = value;
    }
    return root;
  };

  const onSave = () => {
    try {
      const currentJsonStr = jsonState.getJson();
      const parsed = currentJsonStr ? JSON.parse(currentJsonStr) : {};
      const newVal = buildNodeValue(rows);
      const updated = setAtPath(parsed, nodeData?.path, newVal);
      jsonState.setJson(JSON.stringify(updated, null, 2));
      setEditing(false);
    } catch (err) {
      // If parsing failed, keep as-is and do not apply
      console.error("Failed to save node changes", err);
    }
  };

  const onCancelEdit = () => {
    setRows(nodeData?.text ?? []);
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
            <Group spacing="xs">
              {nodeData && !editing ? (
                <Button size="xs" variant="light" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              ) : null}
              {editing ? (
                <>
                  <Button size="xs" color="green" onClick={onSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" variant="subtle" onClick={onCancelEdit}>
                    Cancel
                  </Button>
                </>
              ) : null}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!editing ? (
              <CodeHighlight code={normalizeNodeDataText} miw={350} maw={600} language="json" withCopyButton />
            ) : (
              <Stack spacing="xs">
                {rows.map((row, idx) => (
                  <Group key={`${row.key ?? "_"}-${idx}`} align="flex-start">
                    <TextInput
                      placeholder="key"
                      value={row.key ?? ""}
                      onChange={e => onChangeRow(idx, "key", e.currentTarget.value)}
                      style={{ minWidth: 180 }}
                    />
                    <TextInput
                      placeholder="value"
                      value={row.value as any ?? ""}
                      onChange={e => onChangeRow(idx, "value", e.currentTarget.value)}
                      style={{ minWidth: 300 }}
                    />
                  </Group>
                ))}
              </Stack>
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
