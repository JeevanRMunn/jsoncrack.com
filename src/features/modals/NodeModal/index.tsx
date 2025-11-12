import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [displayValue, setDisplayValue] = useState("");
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initial = normalizeNodeData(nodeData?.text ?? []);
    setEditValue(initial);
    setDisplayValue(initial);
    setIsEditing(false);
  }, [nodeData, opened]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {isEditing ? (
                <>
                  <Button size="xs" variant="outline" onClick={() => { setEditValue(displayValue); setIsEditing(false); setError(null); }}>
                    Cancel
                  </Button>
                  <Button size="xs" color="green" onClick={() => {
                    try {
                      const parsed = JSON.parse(editValue);

                      if (!nodeData?.path || nodeData.path.length === 0) {
                        // replace whole document
                        setContents({ contents: JSON.stringify(parsed, null, 2) });
                      } else {
                        // build new root from existing contents
                        const root = contents ? JSON.parse(contents) : undefined;
                        const newRoot = root === undefined ? {} : JSON.parse(JSON.stringify(root));
                        let cur: any = newRoot;
                        const path = nodeData.path;
                        for (let i = 0; i < path.length - 1; i++) {
                          const seg = path[i];
                          if (cur[seg] === undefined) cur[seg] = typeof path[i + 1] === "number" ? [] : {};
                          cur = cur[seg];
                        }
                        const last = path[path.length - 1];
                        cur[last] = parsed;
                        setContents({ contents: JSON.stringify(newRoot, null, 2) });
                      }

                      setDisplayValue(editValue);
                      setIsEditing(false);
                      setError(null);
                    } catch (e: any) {
                      setError(e?.message || "Invalid JSON");
                    }
                  }}>
                    Save
                  </Button>
                </>
              ) : (
                <Button size="xs" variant="outline" onClick={() => { setIsEditing(true); setError(null); }}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          {isEditing ? (
            <Stack gap="xs">
              <Textarea
                minRows={6}
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace" } }}
              />
              {error ? <Text color="red" fz="xs">{error}</Text> : null}
            </Stack>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={displayValue}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          )}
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
