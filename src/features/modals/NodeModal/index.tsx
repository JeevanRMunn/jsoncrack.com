import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Group, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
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
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  // create an editable initial value that's always valid JSON (string/number/... are JSON values)
  const getValueFromRoot = (path?: NodeData["path"]) => {
    try {
      const root = JSON.parse(getJson());
      if (!path || path.length === 0) return root;
      let cur: any = root;
      for (const seg of path) {
        cur = cur?.[seg as any];
      }
      return cur;
    } catch (e) {
      return undefined;
    }
  };

  const makeInitialEditableValue = (node?: NodeData | null) => {
    if (!node) return "";
    // if node has a path, try to read the actual value from the root JSON so arrays are shown properly
    const value = getValueFromRoot(node.path);
    if (typeof value !== "undefined") return JSON.stringify(value, null, 2);

    const rows = node.text ?? [];
    if (rows.length === 0) return "{}";
    if (rows.length === 1 && !rows[0].key) return JSON.stringify(rows[0].value);
    try {
      return JSON.stringify(JSON.parse(normalizeNodeData(rows)), null, 2);
    } catch (e) {
      return normalizeNodeData(rows);
    }
  };

  useEffect(() => {
    if (editing) setEditValue(makeInitialEditableValue(nodeData));
    else setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, nodeData?.id]);

  // helper to set value at path in an object (returns a new object)
  const setValueAtPath = (obj: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) return value; // replace root
    const cloned = Array.isArray(obj) ? obj.slice() : { ...obj };
    let cur: any = cloned;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof seg === "number") {
        cur[seg] = Array.isArray(cur[seg]) ? cur[seg].slice() : cur[seg] ?? {};
      } else {
        cur[seg] = cur[seg] ? (Array.isArray(cur[seg]) ? cur[seg].slice() : { ...cur[seg] }) : {};
      }
      cur = cur[seg];
    }
    const last = path[path.length - 1] as any;
    cur[last] = value;
    return cloned;
  };

  const saveEdit = () => {
    setError(null);
    try {
      const parsed = JSON.parse(editValue);
      const current = JSON.parse(getJson());
      const updated = setValueAtPath(current, nodeData?.path, parsed);
      setJson(JSON.stringify(updated, null, 2));
      setContents({ contents: JSON.stringify(updated, null, 2) });
      setEditing(false);
    } catch (e: any) {
      setError(e?.message ?? "Invalid JSON");
    }
  };

  const cancelEdit = () => {
    setEditing(false);
    setError(null);
  };

  return (
    <Modal 
      size="auto" 
      opened={opened} 
      onClose={() => { cancelEdit(); onClose?.(); }} 
      centered 
      withCloseButton={false}
      styles={{
        content: { 
          minWidth: '400px',
          maxWidth: '800px' 
        }
      }}
    >
      <Stack pb="sm" gap="sm" style={{ width: '100%' }}>
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group>
              {!editing && (
                <Button size="xs" variant="light" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <Button size="xs" onClick={saveEdit}>
                  Save
                </Button>
              )}
              {editing && (
                <Button size="xs" variant="light" onClick={cancelEdit}>
                  Cancel
                </Button>
              )}
              
              <CloseButton onClick={() => { cancelEdit(); onClose?.(); }} />
              
            </Group>
          </Flex>

          <ScrollArea style={{ width: '100%' }} offsetScrollbars>
            {editing ? (
              <div style={{ width: '100%' }}>
                <Textarea
                  autosize
                  minRows={3}
                  maxRows={24}
                  value={editValue}
                  onChange={e => setEditValue(e.currentTarget.value)}
                  styles={{
                    root: { width: "100%" },
                    input: {
                      fontFamily: "monospace",
                      fontSize: "14px",
                      whiteSpace: "pre",
                      padding: "12px"
                    },
                    wrapper: { width: "100%" }
                  }}
                />
                {error && (
                  <Text color="red" fz="xs" mt="xs">
                    {error}
                  </Text>
                )}
              </div>
            ) : (
              <div style={{ width: '100%' }}>
                <CodeHighlight
                  code={(() => {
                    const v = getValueFromRoot(nodeData?.path);
                    if (typeof v !== "undefined") return JSON.stringify(v, null, 2);
                    return normalizeNodeData(nodeData?.text ?? []);
                  })()}
                  styles={{ 
                    pre: { margin: 0, padding: "12px" }
                  }}
                  language="json"
                  withCopyButton
                />
              </div>
            )}
          </ScrollArea>
        </Stack>
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea style={{ width: '100%' }} offsetScrollbars>
          <CodeHighlight
            code={jsonPathToString(nodeData?.path)}
            styles={{
              pre: { margin: 0, padding: "12px" }
            }}
            language="json"
            copyLabel="Copy to clipboard"
            copiedLabel="Copied to clipboard"
            withCopyButton
          />
        </ScrollArea>
      </Stack>
    </Modal>
  );
};
