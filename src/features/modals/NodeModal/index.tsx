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
  TextInput,
  ColorInput,
  Group,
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
  const setJson = useJson(state => state.setJson); // still here if you need it elsewhere

  const [editing, setEditing] = React.useState(false);
  const [rows, setRows] = React.useState<NodeData["text"]>([]);
  const originalRef = React.useRef<NodeData["text"]>([]);

  // sync local rows when nodeData changes (on node selection / graph rebuild)
  React.useEffect(() => {
    if (nodeData) {
      setRows(nodeData.text ?? []);
      originalRef.current = nodeData.text ?? [];
    } else {
      setRows([]);
      originalRef.current = [];
    }
  }, [nodeData]);

  // helper to convert edited string to primitive where reasonable
  const parsePrimitive = (val: any) => {
    if (val === null || val === undefined) return null;
    const s = String(val).trim();
    if (s === "null") return null;
    if (s === "true") return true;
    if (s === "false") return false;
    if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
    return s;
  };

  const updateRowValue = (idx: number, newValue: any) =>
    setRows(prev => {
      const next = prev.map(r => ({ ...r }));
      if (!next[idx]) return prev;
      // keep type as-is (string/number/null) — value will be parsed on save
      next[idx].value = newValue as any;
      return next;
    });

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group>
              {/* Edit button appears when a node is selected and not currently editing */}
              {!editing && nodeData && (
                <Button
                  size="xs"
                  color="blue"
                  onClick={() => {
                    originalRef.current = nodeData?.text ?? [];
                    setRows(nodeData?.text ?? []);
                    setEditing(true);
                  }}
                >
                  Edit
                </Button>
              )}

              {/* Save / Cancel shown while editing */}
              {editing && (
                <>
                  <Button
                    size="xs"
                    color="green"
                    onClick={async () => {
                      // Save handler: update json at node path and refresh graph
                      try {
                        const raw = getJson();
                        const parsed = JSON.parse(raw);

                        if (nodeData?.path && Array.isArray(nodeData.path)) {
                          // determine if this node is a single-value leaf (no key)
                          const isLeaf =
                            nodeData.text.length === 1 && !nodeData.text[0].key;

                          if (isLeaf) {
                            // set value on parent at last segment
                            const parentPath = nodeData.path.slice(0, -1);
                            const last =
                              nodeData.path[nodeData.path.length - 1];
                            let parent: any = parsed;
                            for (const seg of parentPath) {
                              parent = parent?.[seg as any];
                            }
                            if (parent != null) {
                              const newVal = parsePrimitive(
                                rows[0]?.value ?? rows[0]
                              );
                              parent[last as any] = newVal;
                            }
                          } else {
                            // target should be an object
                            let target: any = parsed;
                            for (const seg of nodeData.path) {
                              if (target == null) break;
                              target = target[seg as any];
                            }

                            if (target && typeof target === "object") {
                              // apply each editable row (skip object/array rows)
                              for (let i = 0; i < rows.length; i++) {
                                const r = rows[i];
                                const orig = originalRef.current[i];
                                if (
                                  r.type === "object" ||
                                  r.type === "array"
                                )
                                  continue;

                                const newKey = r.key ?? null;
                                const newVal = parsePrimitive(
                                  r.value as any
                                );

                                // if key changed, remove old and set new
                                if (
                                  orig &&
                                  orig.key &&
                                  newKey &&
                                  orig.key !== newKey
                                ) {
                                  delete target[orig.key as string];
                                  target[newKey as string] = newVal;
                                } else if (newKey) {
                                  target[newKey as string] = newVal;
                                }
                              }
                            }
                          }
                        }

                        const updated = JSON.stringify(parsed, null, 2);

                        // 🔹 Immediately update the selected node in the graph store
                        if (nodeData) {
                          useGraph.getState().setSelectedNode({
                            ...nodeData,
                            text: rows, // this is what the modal + store should now see
                          });
                        }

                        setEditing(false);

                        // update global contents (this will update the JSON editor)
                        useFile
                          .getState()
                          .setContents({ contents: updated });

                        // optional: trigger a brief loading cycle so graph and editor refresh
                        useGraph.getState().setLoading(true);
                        setTimeout(() => {
                          useGraph.getState().setLoading(false);
                        }, 300);
                      } catch (err) {
                        // fail silently for now
                        setEditing(false);
                      }
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="xs"
                    color="red"
                    onClick={() => {
                      // cancel edits: restore original rows
                      setRows(originalRef.current ?? []);
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}

              <CloseButton
                onClick={() => {
                  setEditing(false);
                  onClose?.();
                }}
              />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!editing ? (
              <CodeHighlight
                code={normalizeNodeData(rows)}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Stack gap="xs">
                {/* render editable rows */}
                {rows.length === 1 &&
                (!rows[0].key || rows[0].key === null) ? (
                  // single value node
                  <TextInput
                    label="Value"
                    value={String(rows[0].value ?? "")}
                    onChange={e => updateRowValue(0, e.target.value)}
                  />
                ) : (
                  rows.map((r, i) => (
                    <div
                      key={`${i}-${String(r.key)}`}
                      style={{ width: "100%" }}
                    >
                      {r.type === "object" || r.type === "array" ? (
                        <Text fz="xs" style={{ marginBottom: 6 }}>
                          {r.key
                            ? `${r.key}: ${
                                r.type === "object"
                                  ? `{${r.childrenCount ?? 0} keys}`
                                  : `[${r.childrenCount ?? 0} items]`
                              }`
                            : r.type}
                        </Text>
                      ) : (
                        <Stack gap="xs" style={{ width: "100%" }}>
                          {r.key ? (
                            r.key === "color" ? (
                              <div>
                                <Text fz="xs" mb={4}>
                                  {r.key}
                                </Text>
                                <ColorInput
                                  value={String(r.value ?? "")}
                                  onChange={val =>
                                    updateRowValue(i, val)
                                  }
                                  withEyeDropper={false}
                                  style={{ width: "100%" }}
                                />
                              </div>
                            ) : (
                              <TextInput
                                label={r.key}
                                value={String(r.value ?? "")}
                                onChange={e =>
                                  updateRowValue(i, e.target.value)
                                }
                                style={{ width: "100%" }}
                              />
                            )
                          ) : (
                            // fallback for unlabeled value
                            <TextInput
                              label="Value"
                              value={String(r.value ?? "")}
                              onChange={e =>
                                updateRowValue(i, e.target.value)
                              }
                              style={{ width: "100%" }}
                            />
                          )}
                        </Stack>
                      )}
                    </div>
                  ))
                )}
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
