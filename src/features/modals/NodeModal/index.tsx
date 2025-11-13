import React, { useEffect, useMemo, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { toast } from "react-hot-toast";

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
  const jsonStr = useJson(state => state.json);

  // Local edit state
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [editPath, setEditPath] = useState<NodeData["path"] | undefined>(undefined);
  const [snapshot, setSnapshot] = useState<string>("");

  const resetEdit = () => {
    setIsEditing(false);
    setEditPath(undefined);
    setSnapshot("");
    setDraft("");
  };

  const getValueByPath = (obj: any, path?: NodeData["path"]) => {
    if (!path || path.length === 0) return obj;
    let cur = obj;
    for (const seg of path) {
      if (cur == null) return undefined;
      cur = cur?.[seg as any];
    }
    return cur;
  };

  const setValueByPath = (obj: any, path: NodeData["path"], value: any) => {
    if (!path || path.length === 0) return value;
    const root = obj;
    let cur = root;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof cur[seg] === "undefined") {
        const nextSeg = path[i + 1];
        cur[seg] = typeof nextSeg === "number" ? [] : {};
      }
      cur = cur[seg];
    }
    const last = path[path.length - 1] as any;
    cur[last] = value;
    return root;
  };

  const effectivePath = isEditing ? editPath : nodeData?.path;

  const currentValueString = useMemo(() => {
    try {
      const parsed = JSON.parse(jsonStr || "{}");
      const value = getValueByPath(parsed, effectivePath);
      return typeof value === "undefined" ? normalizeNodeData(nodeData?.text ?? []) : JSON.stringify(value, null, 2);
    } catch {
      return normalizeNodeData(nodeData?.text ?? []);
    }
  }, [jsonStr, effectivePath, nodeData?.text]);

  const onEdit = () => {
    setEditPath(nodeData?.path);
    const valueStr = currentValueString ?? "";
    setDraft(valueStr);
    setSnapshot(valueStr);
    setIsEditing(true);
  };

  const onCancel = () => {
    resetEdit();
  };

  const onSave = () => {
    try {
      const newValue = JSON.parse(draft);
      const original = JSON.parse(jsonStr || "{}");
      const targetPath = editPath ?? nodeData?.path ?? [];

      // Guard: ensure the underlying data at the target path hasn't changed while editing
      try {
        const latestValue = getValueByPath(original, targetPath);
        const parsedSnapshot = snapshot ? JSON.parse(snapshot) : undefined;
        if (typeof latestValue !== "undefined" && typeof parsedSnapshot !== "undefined") {
          if (JSON.stringify(latestValue) !== JSON.stringify(parsedSnapshot)) {
            toast.error("The data at this location changed while you were editing. Please reopen the editor.");
            return;
          }
        }
      } catch {
        // if snapshot couldn't be parsed, skip this guard
      }

      const updated = setValueByPath(original, targetPath, newValue);
      const updatedStr = JSON.stringify(updated, null, 2);
      // Reflect changes in the left editor immediately
      useFile.getState().setContents({ contents: updatedStr, hasChanges: true, skipUpdate: true });
      // And update the canonical JSON + graph
      useJson.getState().setJson(updatedStr);
      setIsEditing(false);
      setEditPath(undefined);
      setSnapshot("");
      toast.success("Changes saved");
    } catch (e) {
      // Keep editing; optionally we could show a notification
      console.error("Failed to save edited JSON value:", e);
      toast.error("Invalid JSON. Please fix errors and try again.");
    }
  };

  // When modal is closed externally, ensure local edit state is cleared
  useEffect(() => {
    if (!opened) resetEdit();
  }, [opened]);

  // When selected node changes, exit edit mode and show new node info
  useEffect(() => {
    resetEdit();
  }, [nodeData?.id]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex align="center" gap="xs">
              {isEditing ? (
                <>
                  <Button size="xs" variant="filled" color="blue" onClick={onSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={onCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" variant="light" onClick={onEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={() => {
                // Discard changes if any, then close
                resetEdit();
                onClose?.();
              }} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={draft}
                onChange={e => setDraft(e.currentTarget.value)}
                autosize
                minRows={12}
                styles={{
                  input: {
                    fontFamily:
                      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
                    fontSize: "var(--mantine-font-size-sm)",
                    lineHeight: 1.55,
                    width: "100%",
                    minWidth: 350,
                    resize: "none",
                    overflow: "hidden", // let ScrollArea handle the scrollbar
                  },
                }}
              />
            ) : (
              <CodeHighlight code={currentValueString} miw={350} maw={600} language="json" withCopyButton />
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
