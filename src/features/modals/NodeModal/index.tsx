import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { toast } from "react-hot-toast";

// return object from json - includes all fields for editing
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj = {};
  nodeRows?.forEach(row => {
    if (row.key) {
      // For arrays/objects, just indicate they exist; full content is in the graph
      if (row.type === "array") {
        obj[row.key] = `[Array: ${row.childrenCount || 0} items]`;
      } else if (row.type === "object") {
        obj[row.key] = `[Object: ${row.childrenCount || 0} keys]`;
      } else {
        obj[row.key] = row.value;
      }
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
  const setContents = useFile(state => state.setContents);
  const currentJsonStr = useJson(state => state.json);

  const [editing, setEditing] = React.useState(false);
  const [editedText, setEditedText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  // Get the actual value at the node's path from the full JSON
  const getNodeValue = React.useCallback(() => {
    if (!nodeData?.path) return normalizeNodeData(nodeData?.text ?? []);
    
    try {
      const currentObj = JSON.parse(currentJsonStr);
      let value: any = currentObj;
      
      for (const seg of nodeData.path) {
        value = value[seg];
      }
      
      return JSON.stringify(value, null, 2);
    } catch (e) {
      return normalizeNodeData(nodeData?.text ?? []);
    }
  }, [nodeData, currentJsonStr]);

  React.useEffect(() => {
    setEditing(false);
    setError(null);
    setEditedText(getNodeValue());
  }, [nodeData, getNodeValue]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs" wrap="nowrap">
              {!editing && (
                <Button size="sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}

              {editing && (
                <>
                  <Button
                    size="sm"
                    color="green"
                    onClick={async () => {
                      // Save handler
                      try {
                        const parsed = JSON.parse(editedText);

                        // update full json at the node path
                        const currentJsonStr = useJson.getState().json;
                        let currentObj: any = {};
                        try {
                          currentObj = JSON.parse(currentJsonStr);
                        } catch (e) {
                          currentObj = {};
                        }

                        const path = nodeData?.path ?? [];

                        const setByPath = (obj: any, pathArr: any[], value: any) => {
                          if (!pathArr || pathArr.length === 0) return value;
                          let cur = obj;
                          for (let i = 0; i < pathArr.length - 1; i++) {
                            const seg = pathArr[i];
                            const key = typeof seg === "number" ? seg : String(seg);
                            if (cur[key] === undefined) {
                              // create array if next key is a number
                              const nextSeg = pathArr[i + 1];
                              cur[key] = typeof nextSeg === "number" ? [] : {};
                            }
                            cur = cur[key];
                          }
                          const last = pathArr[pathArr.length - 1];
                          const lastKey = typeof last === "number" ? last : String(last);
                          cur[lastKey] = value;
                          return obj;
                        };

                        const newObj = setByPath(currentObj, path as any[], parsed);
                        const newJsonStr = JSON.stringify(newObj, null, 2);

                        // update global json and left editor contents
                        setJson(newJsonStr);
                        setContents({ contents: newJsonStr, hasChanges: false, skipUpdate: true });

                        // after graph rebuild, set selected node to the node at same path
                        const nodes = useGraph.getState().nodes;
                        const match = nodes.find(n => JSON.stringify(n.path) === JSON.stringify(path));
                        if (match) useGraph.getState().setSelectedNode(match);

                        setEditing(false);
                        setError(null);
                      } catch (err: any) {
                        setError(err?.message || String(err));
                        toast.error("Failed to save: Invalid JSON");
                      }
                    }}
                  >
                    Save
                  </Button>

                  <Button
                    size="sm"
                    color="red"
                    variant="light"
                    onClick={() => {
                      // cancel edits
                      setEditing(false);
                      setEditedText(getNodeValue());
                      setError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}

              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <div style={{ minWidth: 350, maxWidth: 600 }}>
                <Textarea
                  minRows={6}
                  value={editedText}
                  onChange={e => setEditedText(e.currentTarget.value)}
                />
                {error && (
                  <Text color="red" fz="xs">
                    {error}
                  </Text>
                )}
              </div>
            ) : (
              <CodeHighlight
                code={getNodeValue()}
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
