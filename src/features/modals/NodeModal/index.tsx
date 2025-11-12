import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput } from "@mantine/core";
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
  const [editing, setEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState<string>("{}");
  const [fields, setFields] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    // reset edited content and fields to reflect current node data whenever the modal opens or nodeData changes
    if (!opened) return;
    setEditing(false);
    const rows = nodeData?.text ?? [];
    setEditedContent(normalizeNodeData(rows));
    const primitiveRows = rows.filter(r => r.type !== "array" && r.type !== "object" && r.key !== null);
    if (primitiveRows.length > 0) {
      const obj: Record<string, string> = {};
      primitiveRows.forEach(r => {
        const k = String(r.key);
        obj[k] = r.value === null || typeof r.value === "undefined" ? "" : String(r.value);
      });
      setFields(obj);
    } else {
      setFields({});
    }
  }, [nodeData, opened]);

  const updateNodeInJson = (newValue: any) => {
    try {
      const currentJson = useFile.getState().contents || useJson.getState().getJson();
      const parsedRoot = JSON.parse(currentJson);
      const path = nodeData?.path ?? [];

      // If path is empty, replace root
      if (!path || path.length === 0) {
        // if both current root and newValue are plain objects, merge primitives instead of replacing
        if (
          parsedRoot &&
          typeof parsedRoot === "object" &&
          !Array.isArray(parsedRoot) &&
          newValue &&
          typeof newValue === "object" &&
          !Array.isArray(newValue)
        ) {
          Object.keys(newValue).forEach(k => {
            (parsedRoot as any)[k] = (newValue as any)[k];
          });
          const newJsonRoot = JSON.stringify(parsedRoot, null, 2);
          useJson.getState().setJson(newJsonRoot);
          useFile.getState().setContents({ contents: newJsonRoot, hasChanges: true, skipUpdate: true });
          return;
        }

        useJson.getState().setJson(JSON.stringify(newValue, null, 2));
        useFile.getState().setContents({ contents: JSON.stringify(newValue, null, 2), hasChanges: true, skipUpdate: true });
        return;
      }

      // Navigate to parent and set
      let ref: any = parsedRoot;
      for (let i = 0; i < path.length - 1; i++) {
        ref = ref[path[i]] as any;
      }
      const last = path[path.length - 1] as any;
      const existing = ref[last];

      // If existing is an object (not array) and newValue is an object, merge primitives into existing
      if (
        existing &&
        typeof existing === "object" &&
        !Array.isArray(existing) &&
        newValue &&
        typeof newValue === "object" &&
        !Array.isArray(newValue)
      ) {
        Object.keys(newValue).forEach(k => {
          (existing as any)[k] = (newValue as any)[k];
        });
        // ensure ref still points to existing
        ref[last] = existing;
      } else {
        // otherwise replace
        ref[last] = newValue;
      }

      const newJson = JSON.stringify(parsedRoot, null, 2);
      useJson.getState().setJson(newJson);
      useFile.getState().setContents({ contents: newJson, hasChanges: true, skipUpdate: true });
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {!editing ? (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setEditing(true)}
                >
                  Edit
                </Button>
              ) : (
                <>
                  <Button
                    size="xs"
                    color="green"
                    onClick={() => {
                      try {
                        let parsed: any;

                        // if we have per-key fields, build object from them
                        if (fields && Object.keys(fields).length > 0) {
                          parsed = {} as Record<string, any>;
                          for (const k of Object.keys(fields)) {
                            const raw = fields[k];
                            try {
                              parsed[k] = JSON.parse(raw);
                            } catch {
                              parsed[k] = raw;
                            }
                          }
                        } else {
                          try {
                            parsed = JSON.parse(editedContent);
                          } catch (err) {
                            // If this node is a primitive leaf (single value, no key) allow raw strings
                            const isLeaf = nodeData && nodeData.text && nodeData.text.length === 1 && !nodeData.text[0].key;
                            if (isLeaf) {
                              parsed = editedContent;
                            } else {
                              throw err;
                            }
                          }
                        }

                        updateNodeInJson(parsed);
                        setEditing(false);
                        onClose?.();
                      } catch (err: any) {
                        alert("Invalid JSON: " + (err?.message || ""));
                      }
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="xs"
                    color="gray"
                    variant="outline"
                    onClick={() => {
                      // reset fields and content to original node values
                      setEditedContent(normalizeNodeData(nodeData?.text ?? []));
                      const rows = nodeData?.text ?? [];
                      const primitiveRows = rows.filter(r => r.type !== "array" && r.type !== "object" && r.key !== null);
                      if (primitiveRows.length > 0) {
                        const obj: Record<string, string> = {};
                        primitiveRows.forEach(r => {
                          const k = String(r.key);
                          obj[k] = r.value === null || typeof r.value === "undefined" ? "" : String(r.value);
                        });
                        setFields(obj);
                      } else {
                        setFields({});
                      }
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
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
              // if leaf node (single unnamed value) show single input, otherwise show labeled inputs per key
              (() => {
                const isLeaf = nodeData && nodeData.text && nodeData.text.length === 1 && !nodeData.text[0].key;
                if (isLeaf) {
                  return (
                    <TextInput
                      value={editedContent}
                      onChange={e => setEditedContent(e.currentTarget.value)}
                      styles={{ input: { fontFamily: "monospace" } }}
                    />
                  );
                }

                // render inputs for each primitive field
                return (
                  <Stack gap="xs">
                    {Object.keys(fields).map(key => (
                      <div key={key}>
                        <Text fz="xs" fw={600} mb={4}>
                          {key}
                        </Text>
                        <TextInput
                          value={fields[key]}
                          onChange={e => setFields(prev => ({ ...prev, [key]: e.currentTarget.value }))}
                          styles={{ input: { fontFamily: "monospace" } }}
                        />
                      </div>
                    ))}
                  </Stack>
                );
              })()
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
