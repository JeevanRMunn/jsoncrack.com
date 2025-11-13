import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, unknown> = {};
  nodeRows.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editedRows, setEditedRows] = React.useState<NodeData["text"] | null>(null);

  React.useEffect(() => {
    setIsEditing(false);
    setEditedRows(nodeData?.text ?? null);
  }, [nodeData, opened]);

  function parsePossibleValue(val: string) {
    if (val === "null") return null;
    const n = Number(val);
    return isFinite(n) && String(n) === val ? n : val;
  }

  function setValueAtPath(root: any, path: Array<string | number> | undefined, newValue: any) {
    if (!path || path.length === 0) return newValue;

    const clone =
      Array.isArray(root) ? [...root] : root && typeof root === "object" ? { ...root } : {};
    let cur: any = clone;

    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      const nextKey = path[i + 1];

      const existing = cur[key as any];

      let nextBranch;
      if (existing !== undefined && existing !== null) {
        nextBranch = Array.isArray(existing) ? [...existing] : { ...existing };
      } else {
        nextBranch = typeof nextKey === "number" ? [] : {};
      }

      cur[key as any] = nextBranch;
      cur = nextBranch;
    }

    const last = path[path.length - 1];
    cur[last as any] = newValue;
    return clone;
  }

  function getValueAtPath(root: any, path: Array<string | number> | undefined) {
    if (!path || path.length === 0) return root;
    let cur = root;
    for (let i = 0; i < path.length; i++) {
      if (cur == null) return undefined;
      cur = cur[path[i] as any];
    }
    return cur;
  }

  const handleStartEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditedRows(prev => prev ?? (nodeData?.text ?? null));
    setIsEditing(true);
  };

  const handleCancel = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditedRows(nodeData?.text ?? null);
    setIsEditing(false);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editedRows || !nodeData) return;

    try {
      const currentJsonStr = useJson.getState().getJson();
      const parsed = currentJsonStr ? JSON.parse(currentJsonStr) : null;

      let newValue: any;
      if (editedRows.length === 1 && !editedRows[0].key) {
        newValue = parsePossibleValue(String(editedRows[0].value ?? ""));
      } else {
        const existingAtPath = getValueAtPath(parsed, nodeData.path);
        const base =
          existingAtPath && typeof existingAtPath === "object"
            ? { ...existingAtPath }
            : {};

        editedRows.forEach(r => {
          if (r.key && r.type !== "object" && r.type !== "array") {
            base[r.key] = parsePossibleValue(String(r.value ?? ""));
          }
        });

        newValue = base;
      }

      const updatedRoot = setValueAtPath(parsed, nodeData.path, newValue);
      setJson(JSON.stringify(updatedRoot));
      setIsEditing(false);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to save node from modal", err);
    }
  };

  const contentRows: NodeData["text"] = editedRows ?? nodeData?.text ?? [];

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>

            <Flex align="center" gap="xs">
              {!isEditing ? (
                <Button size="xs" onClick={handleStartEdit} disabled={!nodeData}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}

              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={normalizeNodeData(contentRows)}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {editedRows?.map((row, idx) => {
                  if (row.type === "object" || row.type === "array") {
                    return (
                      <Text key={idx} fz="xs" c="dimmed">
                        {row.key ?? "(nested)"}: {row.type} (not editable here)
                      </Text>
                    );
                  }

                  const label = row.key ?? "Value";

                  return (
                    <div
                      key={idx}
                      style={{ display: "flex", flexDirection: "column", gap: 4 }}
                    >
                      <Text fz="xs" fw={500}>
                        {label}
                      </Text>
                      <input
                        value={String(row.value ?? "")}
                        onChange={e => {
                          const val = e.target.value;
                          setEditedRows(prev =>
                            prev
                              ? prev.map((r, i) =>
                                  i === idx ? { ...r, value: val } : r
                                )
                              : prev
                          );
                        }}
                        style={{
                          padding: 4,
                          fontSize: 12,
                          borderRadius: 4,
                          border: "1px solid #ccc",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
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
