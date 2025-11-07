import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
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
  const [isEditing, setIsEditing] = React.useState(false);
  const [editText, setEditText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsEditing(false);
    setError(null);
    setEditText("");
  }, [opened]);

  React.useEffect(() => {
    if (nodeData) setEditText(normalizeNodeData(nodeData.text));
  }, [nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                minRows={6}
                maxRows={20}
                value={editText}
                onChange={e => setEditText(e.currentTarget.value)}
                autosize
              />
            )}
          </ScrollArea.Autosize>
        </Stack>
        <Flex gap="sm" align="center" justify="space-between">
          <Text fz="xs" fw={500}>
            JSON Path
          </Text>
          <div>
            {!isEditing ? (
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  setEditText(normalizeNodeData(nodeData?.text ?? []));
                  setIsEditing(true);
                }}
              >
                Edit
              </Button>
            ) : (
              <>
                <Button
                  size="xs"
                  color="blue"
                  onClick={() => {
                    // Save handler
                    try {
                      const originalJson = useJson.getState().getJson();
                      const parsed = JSON.parse(originalJson);

                      const newVal = (() => {
                        const trimmed = editText?.trim();
                        if (!trimmed) return null;
                        try {
                          return JSON.parse(trimmed);
                        } catch {
                          // treat as raw string
                          return trimmed;
                        }
                      })();

                      const path = nodeData?.path ?? [];

                      if (!nodeData) throw new Error("No node selected");

                      let updatedJsonStr: string | null = null;

                      if (!path || path.length === 0) {
                        // root replacement
                        updatedJsonStr = JSON.stringify(newVal, null, 2);
                        useJson.getState().setJson(updatedJsonStr);
                      } else {
                        // navigate to target to validate path exists
                        let target: any = parsed;
                        for (let i = 0; i < path.length; i++) {
                          const key = path[i] as any;
                          target = target?.[key];
                        }

                        if (target === undefined) {
                          throw new Error("Target path not found in JSON");
                        }

                        // If the node represents a single value (no keys), replace value at path
                        const hasKeys = nodeData.text.some(t => t.key !== null && t.key !== undefined);
                        if (!hasKeys) {
                          // replace the value at the path
                          const parentPath = path.slice(0, -1);
                          let parent: any = parsed;
                          for (let i = 0; i < parentPath.length; i++) parent = parent[parentPath[i] as any];
                          const lastKey = path[path.length - 1] as any;
                          parent[lastKey] = newVal;
                          updatedJsonStr = JSON.stringify(parsed, null, 2);
                          useJson.getState().setJson(updatedJsonStr);
                        } else {
                          // object node -> replace entire object at path
                          if (typeof newVal === "object" && newVal !== null && !Array.isArray(newVal)) {
                            const parentPath = path.slice(0, -1);
                            let parent: any = parsed;
                            for (let i = 0; i < parentPath.length; i++) parent = parent[parentPath[i] as any];
                            const lastKey = path[path.length - 1] as any;
                            parent[lastKey] = newVal;
                            updatedJsonStr = JSON.stringify(parsed, null, 2);
                            useJson.getState().setJson(updatedJsonStr);
                          } else {
                            throw new Error("Edited content must be a JSON object for this node");
                          }
                        }
                      }

                      // update file editor contents if we changed JSON
                      if (updatedJsonStr) {
                        try {
                          useFile.getState().setContents({ contents: updatedJsonStr, hasChanges: true, skipUpdate: true });
                        } catch (e) {
                          // ignore
                        }
                        // force graph refresh
                        try {
                          useGraph.getState().setGraph(useJson.getState().getJson());
                        } catch (e) {
                          // ignore
                        }
                      }

                      setIsEditing(false);
                      setError(null);
                      if (onClose) onClose();
                    } catch (e: any) {
                      setError(e?.message ?? "Failed to save");
                    }
                  }}
                >
                  Save
                </Button>
                <Button size="xs" variant="outline" color="red" ml={8} onClick={() => { setIsEditing(false); setEditText(normalizeNodeData(nodeData?.text ?? [])); setError(null); }}>
                  Cancel
                </Button>
              </>
            )}
          </div>
        </Flex>
        {error && <Text color="red" fz="xs">{error}</Text>}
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
