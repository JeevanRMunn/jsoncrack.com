import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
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
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  const [rows, setRows] = React.useState<NodeData["text"]>([]);

  React.useEffect(() => {
    setEditing(false);
    setRows(nodeData?.text ?? []);
  }, [nodeData, opened]);

  const parseValue = (val: any) => {
    if (val === null) return null;
    if (typeof val !== "string") return val;
    const trimmed = val.trim();
    if (trimmed === "null") return null;
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;
    // try number
    if (!Number.isNaN(Number(trimmed)) && trimmed !== "") return Number(trimmed);
    // try JSON
    try {
      return JSON.parse(trimmed);
    } catch (_e) {
      return val;
    }
  };

  const setValueAtPath = (obj: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) return value; // root
    let cur = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof seg === "number") {
        cur = cur[seg];
      } else {
        cur = cur[seg];
      }
    }
    const last = path[path.length - 1] as any;
    cur[last] = value;
    return obj;
  };

  const handleSave = () => {
    if (!nodeData) return;

    // build new value for this node based on edited rows
    let newValue: any = null;
    if (rows.length === 1 && !rows[0].key) {
      // primitive
      newValue = parseValue(String(rows[0].value));
    } else {
      const obj: any = {};
      rows.forEach(r => {
        if (r.key) {
          if (r.type === "object") obj[r.key] = {};
          else if (r.type === "array") obj[r.key] = [];
          else obj[r.key] = parseValue(String(r.value));
        }
      });
      newValue = obj;
    }

    try {
      const current = JSON.parse(getJson());
      const updated = setValueAtPath(current, nodeData.path, newValue);
      const updatedStr = JSON.stringify(updated, null, 2);

      // update both file contents (left editor) and the json store (graph)
      setContents({ contents: updatedStr, hasChanges: false });
      setJson(updatedStr);

      setEditing(false);
      onClose?.();
    } catch (e) {
      // fallback: do nothing if parse fails
      console.error("Failed to save node edit", e);
    }
  };

  const handleCancel = () => {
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
            <Group>
              {!editing && (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" color="blue" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="subtle" onClick={handleCancel}>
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
              <Stack>
                {rows.map((r, idx) => (
                  <Group key={idx} align="flex-start">
                    <TextInput
                      style={{ flex: 1 }}
                      label="Key"
                      value={r.key ?? ""}
                      onChange={e => {
                        const newRows = [...rows];
                        newRows[idx] = { ...newRows[idx], key: e.currentTarget.value } as any;
                        setRows(newRows);
                      }}
                    />
                    <TextInput
                      style={{ flex: 2 }}
                      label="Value"
                      value={r.value === null ? "null" : String(r.value ?? "")}
                      onChange={e => {
                        const newRows = [...rows];
                        newRows[idx] = { ...newRows[idx], value: e.currentTarget.value } as any;
                        setRows(newRows);
                      }}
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
