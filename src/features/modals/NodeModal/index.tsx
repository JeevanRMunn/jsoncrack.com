import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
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
  const nodes = useGraph(state => state.nodes);
  const getJson = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);
  const setGraph = useGraph(state => state.setGraph);
  const setSelectedNode = useGraph(state => state.setSelectedNode);

  const [editing, setEditing] = React.useState(false);
  const [fields, setFields] = React.useState<
    { key: string | null; value: string; type: NodeData["text"][number]["type"]; index: number }[]
  >([]);

  React.useEffect(() => {
    if (!opened) {
      setEditing(false);
      setFields([]);
      return;
    }

    if (nodeData) {
      const nextFields: { key: string | null; value: string; type: NodeData["text"][number]["type"]; index: number }[] = [];
      // If single root primitive without a key, allow editing the value itself
      if (nodeData.text.length === 1 && !nodeData.text[0].key) {
        nextFields.push({ key: null, value: String(nodeData.text[0].value ?? ""), type: nodeData.text[0].type, index: 0 });
      } else {
        nodeData.text.forEach((row, idx) => {
          if (row.type !== "array" && row.type !== "object") {
            nextFields.push({ key: row.key, value: String(row.value ?? ""), type: row.type, index: idx });
          }
        });
      }

      setFields(nextFields);
    }
  }, [opened, nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group>
              {editing ? (
                <>
                  <Button size="xs" variant="outline" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button
                    size="xs"
                    onClick={async () => {
                      if (!nodeData) return;
                      try {
                        const jsonStr = getJson();
                        const { parse } = await import("jsonc-parser");
                        const root = parse(jsonStr);

                        const setAtPath = (obj: any, path: any[], value: any) => {
                          if (!path || path.length === 0) return value;
                          const last = path[path.length - 1];
                          let cur = obj;
                          for (let i = 0; i < path.length - 1; i++) {
                            const seg = path[i];
                            if (cur[seg] === undefined) cur[seg] = typeof path[i + 1] === "number" ? [] : {};
                            cur = cur[seg];
                          }
                          cur[last] = value;
                          return obj;
                        };

                        let newRoot = root;

                        for (const f of fields) {
                          const targetPath = Array.isArray(nodeData.path) ? [...nodeData.path] : [];
                          if (f.key !== null) targetPath.push(f.key);

                          // Determine typed value
                          let typedValue: any = f.value;
                          if (f.type === "number") {
                            const num = Number(f.value);
                            typedValue = Number.isNaN(num) ? f.value : num;
                          } else if (f.type === "boolean") {
                            typedValue = f.value === "true" || f.value === "1";
                          } else if (f.type === "null") {
                            typedValue = null;
                          }

                          if (targetPath.length === 0) {
                            // replace root
                            newRoot = typedValue;
                          } else {
                            setAtPath(newRoot, targetPath, typedValue);
                          }
                        }

                        // update the editor contents so the text editor reflects changes
                        await setContents({ contents: JSON.stringify(newRoot, null, 2), hasChanges: true });
                        
                        // Immediately rebuild the graph so the modal reflects updated node data
                        setGraph(JSON.stringify(newRoot, null, 2));
                        
                        // Small delay to ensure the graph store update propagates to nodeData
                        await new Promise(resolve => setTimeout(resolve, 50));
                        
                        // Find and re-select the updated node with new values
                        if (nodeData?.id) {
                          const updatedNode = useGraph.getState().nodes.find(n => n.id === nodeData.id);
                          if (updatedNode) {
                            setSelectedNode(updatedNode);
                          }
                        }
                        
                        // Exit edit mode but keep modal open; selectedNode will update from graph store
                        setEditing(false);
                      } catch (err) {
                        // fallback: do nothing
                        console.error(err);
                      }
                    }}
                  >
                    Save
                  </Button>
                </>
              ) : (
                <>
                  <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                  <CloseButton onClick={onClose} />
                </>
              )}
            </Group>
          </Flex>

          {editing ? (
            <Stack gap="xs">
              {fields.length === 0 && <Text c="dimmed">No editable fields</Text>}
              {fields.map(f => (
                <TextInput
                  key={`${String(f.key)}-${f.index}`}
                  label={f.key ?? "Value"}
                  value={f.value}
                  onChange={ev =>
                    setFields(prev => prev.map(p => (p.index === f.index ? { ...p, value: ev.currentTarget.value } : p)))
                  }
                />
              ))}
            </Stack>
          ) : (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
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
