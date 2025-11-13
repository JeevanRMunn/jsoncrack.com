import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  Textarea,
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { jsonToContent } from "../../../lib/utils/jsonAdapter";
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
  const [editing, setEditing] = useState(false);
  const [editedText, setEditedText] = useState<string>(normalizeNodeData(nodeData?.text ?? []));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) setEditedText(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData, editing]);

  const handleCancel = () => {
    setEditing(false);
    setEditedText(normalizeNodeData(nodeData?.text ?? []));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // parse current full JSON
      const currentJsonStr = useJson.getState().json;
      const doc = currentJsonStr ? JSON.parse(currentJsonStr) : {};

      // determine if node is primitive
      const rows = nodeData?.text ?? [];
      const isPrimitive = rows.length === 1 && !rows[0].key;

      let newValue: any;
      try {
        newValue = JSON.parse(editedText);
      } catch (err) {
        if (isPrimitive) {
          newValue = editedText;
        } else {
          throw new Error("Invalid JSON for object/array nodes");
        }
      }

      // helpers to get/set value at path
      const getAtPath = (root: any, path: NodeData["path"] | undefined) => {
        if (!path || path.length === 0) return root;
        let cur = root;
        for (let i = 0; i < path.length; i++) {
          const key = path[i] as any;
          if (cur == null) return undefined;
          cur = typeof key === "number" ? cur[key] : cur[key];
        }
        return cur;
      };

      const setAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
        if (!path || path.length === 0) return value;
        let cur = root;
        for (let i = 0; i < path.length - 1; i++) {
          const key = path[i] as any;
          if (cur[key] == null) {
            const nextKey = path[i + 1] as any;
            cur[key] = typeof nextKey === "number" ? [] : {};
          }
          cur = typeof key === "number" ? cur[key] : cur[key];
        }
        const last = path[path.length - 1] as any;
        if (typeof last === "number") cur[last] = value;
        else cur[last] = value;
        return root;
      };

      // decide merging strategy to preserve nested fields
      const existingValue = getAtPath(doc, nodeData?.path);
      let finalValue: any;

      if (Array.isArray(existingValue)) {
        finalValue = newValue;
      } else if (
        existingValue &&
        typeof existingValue === "object" &&
        !Array.isArray(existingValue) &&
        newValue &&
        typeof newValue === "object" &&
        !Array.isArray(newValue)
      ) {
        finalValue = { ...existingValue, ...newValue };
      } else {
        finalValue = newValue;
      }

      const updatedDoc = setAtPath(doc, nodeData?.path, finalValue);
      const updatedJsonStr = JSON.stringify(updatedDoc, null, 2);

      // update graph immediately
      useJson.getState().setJson(updatedJsonStr);

      // update left editor contents in current format
      const format = useFile.getState().format;
      try {
        const converted = await jsonToContent(updatedJsonStr, format);
        useFile.getState().setContents({ contents: converted, hasChanges: true, format });
      } catch (convErr) {
        console.warn("Failed to convert JSON to current format", convErr);
      }

      toast.success("Node updated");
      setEditing(false);
      onClose?.();
    } catch (error: any) {
      toast.error(error?.message ?? "Failed to save node");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex direction="column">
            <Flex justify="space-between" align="center" style={{ marginBottom: 16 }}>
              <Text fz="lg" fw={400}>
                Node Content
              </Text>
              <CloseButton onClick={onClose} />
            </Flex>

            <Flex justify="space-between" align="center">
              <Text fz="xs" fw={500}>
                Content
              </Text>
              <Group>
                {editing ? (
                  <>
                    <Button
                      size="xs"
                      variant="filled"
                      color="green"
                      onClick={handleSave}
                      loading={saving}
                    >
                      Save
                    </Button>
                    <Button size="xs" variant="default" onClick={handleCancel}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button size="xs" variant="filled" color="blue" onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                )}
              </Group>
            </Flex>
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
              <div style={{ minWidth: 350, maxWidth: 600 }}>
                <Textarea
                  value={editedText}
                  onChange={e => setEditedText(e.currentTarget.value)}
                  autosize
                  minRows={6}
                />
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
