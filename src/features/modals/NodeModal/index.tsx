import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { useState } from "react";

// return the JSON content for the node at `path` from the full document `jsonStr`.
// This preserves nested objects/arrays. If the path or json is not available,
// fall back to a best-effort string built from node rows.
const normalizeNodeData = (path: NodeData["path"] | undefined, jsonStr: string | undefined, fallbackRows?: NodeData["text"]) => {
  // try to extract from the full json string if possible
  if (jsonStr) {
    try {
      const root = JSON.parse(jsonStr);
      if (!path || path.length === 0) return JSON.stringify(root, null, 2);

      let cur: any = root;
      for (let i = 0; i < path.length; i++) {
        const seg = path[i] as any;
        if (cur === undefined || cur === null) {
          cur = undefined;
          break;
        }
        cur = cur[seg];
      }

      if (cur !== undefined) {
        // return the subtree at this path
        return typeof cur === "string" ? JSON.stringify(cur) : JSON.stringify(cur, null, 2);
      }
    } catch (e) {
      // ignore and fall back
    }
  }

  // fallback: previous behavior (build object from node rows, skipping nested markers)
  const nodeRows = fallbackRows;
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: any = {};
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
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = useState(false);
  const [editorValue, setEditorValue] = useState(() => normalizeNodeData(nodeData?.path, json, nodeData?.text ?? []));

  // keep editor value in sync when selected node changes
  // simpler approach: update when modal opens or nodeData changes
  React.useEffect(() => {
    setEditorValue(normalizeNodeData(nodeData?.path, json, nodeData?.text ?? []));
    setIsEditing(false);
  }, [nodeData?.id, opened]);

  const applyEditToJson = (path: NodeData['path'] | undefined, newContent: string) => {
    // get root
    let root: any;
    try {
      root = JSON.parse(json);
    } catch (e) {
      // if current json is invalid, do nothing
      // could show an error later
      return;
    }

    // parse newContent - can be primitive or object/array
    let parsed: any;
    try {
      parsed = JSON.parse(newContent);
    } catch (e) {
      // try to treat as raw string/number/boolean
      const trimmed = newContent.trim();
      if (trimmed === "null") parsed = null;
      else if (trimmed === "true") parsed = true;
      else if (trimmed === "false") parsed = false;
      else if (!Number.isNaN(+trimmed) && trimmed !== "") parsed = +trimmed;
      else parsed = trimmed;
    }

    const newRoot = root;

    if (!path || path.length === 0) {
      // replace whole document
      const newJsonWhole = JSON.stringify(parsed, null, 2);
      // update editor contents and global json
      setContents({ contents: newJsonWhole, hasChanges: true, skipUpdate: true });
      setJson(newJsonWhole);
      return;
    }

    // traverse root following path and set value
    const lastIndex = path.length - 1;
    let cur: any = root;
    for (let i = 0; i < lastIndex; i++) {
      const seg = path[i] as any;
      if (typeof seg === 'number') {
        if (!Array.isArray(cur[seg])) {
          // nothing, but still try
        }
        cur = cur[seg];
      } else {
        if (cur[seg] === undefined) cur[seg] = {};
        cur = cur[seg];
      }
      if (cur === undefined || cur === null) break;
    }

    const lastSeg = path[lastIndex] as any;
    if (typeof lastSeg === 'number') {
      if (!Array.isArray(cur)) {
        // create array if needed
        cur = [];
      }
      cur[lastSeg] = parsed;
    } else {
      cur[lastSeg] = parsed;
    }

    const newJson = JSON.stringify(root, null, 2);
    // update editor contents so left editor reflects change immediately
    setContents({ contents: newJson, hasChanges: true, skipUpdate: true });
    setJson(newJson);
  };

  const onSave = () => {
    applyEditToJson(nodeData?.path, editorValue);
    setIsEditing(false);
    onClose && onClose();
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
              {isEditing ? (
                <>
                  <Button size="xs" color="green" onClick={onSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={350} maw={800}>
            {isEditing ? (
              <Textarea
                minRows={6}
                maxRows={20}
                value={editorValue}
                onChange={e => setEditorValue(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace" } }}
              />
              ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.path, json, nodeData?.text ?? [])}
                miw={350}
                maw={800}
                language="json"
                withCopyButton
              />
            )}
          </ScrollArea.Autosize>
        </Stack>
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={800}>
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
