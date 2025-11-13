import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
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
  const [editing, setEditing] = useState(false);
  const [editedText, setEditedText] = useState("");

  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);

  const originalText = normalizeNodeData(nodeData?.text ?? []);

  const handleEdit = () => {
    setEditedText(originalText);
    setEditing(true);
  };

  const handleCancel = () => {
    setEditedText("");
    setEditing(false);
  };

  const applyEditedValueToJson = (valueStr: string) => {
    let parsed: any;
    try {
      parsed = JSON.parse(valueStr);
    } catch (e) {
      // treat as raw string/primitive - try to interpret numbers/booleans
      if (valueStr === "null") parsed = null;
      else if (valueStr === "true") parsed = true;
      else if (valueStr === "false") parsed = false;
      else if (!Number.isNaN(Number(valueStr))) parsed = Number(valueStr);
      else parsed = valueStr;
    }

    try {
      const fullJsonStr = getJson();
      const fullObj = fullJsonStr ? JSON.parse(fullJsonStr) : parsed;

      const path = nodeData?.path ?? [];

      if (!path || path.length === 0) {
        // replace root
        // If root is an object and parsed is object, merge keys instead of replacing
        if (typeof fullObj === "object" && fullObj !== null && typeof parsed === "object" && parsed !== null) {
          const merged = { ...fullObj, ...parsed };
          setContents({ contents: JSON.stringify(merged, null, 2), hasChanges: true });
        } else {
          setContents({ contents: JSON.stringify(parsed, null, 2), hasChanges: true });
        }
        return;
      }

      // navigate to parent
      let target: any = fullObj;
      for (let i = 0; i < path.length - 1; i++) {
        const seg: any = path[i] as any;
        if (typeof seg === "number") {
          target = target[seg];
        } else {
          target = target[seg];
        }
      }

      const lastSeg: any = path[path.length - 1] as any;
      // Decide whether to merge or replace based on node content
      const isObjectLike = nodeData?.text && nodeData.text.some(t => t.key !== null);

      if (isObjectLike && typeof parsed === "object" && parsed !== null) {
        // ensure target[lastSeg] exists and is object
        if (typeof target[lastSeg] !== "object" || target[lastSeg] === null) {
          target[lastSeg] = {};
        }
        Object.keys(parsed).forEach(k => {
          target[lastSeg][k] = parsed[k];
        });
      } else {
        // primitive or array - replace
        target[lastSeg] = parsed;
      }

      setContents({ contents: JSON.stringify(fullObj, null, 2), hasChanges: true });
    } catch (e) {
      // if anything fails, fallback to setting raw contents
      setContents({ contents: JSON.stringify(valueStr, null, 2), hasChanges: true });
    }
  };

  const handleSave = () => {
    applyEditedValueToJson(editedText);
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
                <Button size="xs" variant="default" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" color="blue" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <Textarea
                minRows={6}
                value={editedText}
                onChange={e => setEditedText(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace" } }}
              />
            ) : (
              <CodeHighlight
                code={originalText}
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
