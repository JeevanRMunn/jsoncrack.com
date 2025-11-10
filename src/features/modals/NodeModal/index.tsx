import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import { parseTree, findNodeAtLocation } from "jsonc-parser";
import { contentToJson } from "../../../lib/utils/jsonAdapter";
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
  const [editMode, setEditMode] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const getContents = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);
  const getFormat = useFile(state => state.getFormat);

  // Reset edit state when modal closes (clicking outside or X button)
  React.useEffect(() => {
    if (!opened) {
      setEditMode(false);
      setEditValue("");
    }
  }, [opened]);

  const handleStartEdit = () => {
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditValue("");
  };

const handleSaveEdit = async () => {
  try {
    // Parse edited snippet
    let parsedEdit: any;
    try {
      parsedEdit = JSON.parse(editValue);
    } catch {
      toast.error("Please enter valid JSON");
      return;
    }

    // Parse full JSON document
    const contents = getContents();
    let fullJson: any;
    try {
      fullJson = JSON.parse(contents);
    } catch {
      toast.error("Full document is not valid JSON");
      return;
    }

    // Prepare newJson clone
    let newJson: any;
    if (!nodeData?.path || nodeData.path.length === 0) {
      // Editing root
      newJson = parsedEdit;
    } else {
      newJson = structuredClone(fullJson);

      // Walk to parent of the node
      let curr: any = newJson;
      for (let i = 0; i < nodeData.path.length - 1; i++) {
        curr = curr[nodeData.path[i]];
      }
      const lastKey = nodeData.path[nodeData.path.length - 1];
      const originalNode = curr[lastKey];

      // If originalNode is a plain object and parsedEdit is a plain object,
      // update shallow fields while preserving nested objects/arrays
      const isPlainObject = (x: any) =>
        typeof x === "object" && x !== null && !Array.isArray(x);

      if (isPlainObject(originalNode) && isPlainObject(parsedEdit)) {
        // Clone originalNode so we can mutate without touching other refs
        const merged = structuredClone(originalNode);

        // Add or overwrite keys from the edited snippet
        for (const [k, v] of Object.entries(parsedEdit)) {
          merged[k] = v;
        }

        // Delete keys that user removed only if original value was primitive (or null)
        for (const k of Object.keys(originalNode)) {
          if (!(k in parsedEdit)) {
            const origVal = originalNode[k];
            const origIsObject = typeof origVal === "object" && origVal !== null;
            const origIsArray = Array.isArray(origVal);

            // If original value was object/array, we PRESERVE it (child node).
            // If original value was primitive (string/number/boolean/null), we delete it.
            if (!origIsObject || origIsArray) {
              // We delete only when origVal is primitive OR null (i.e., not object)
              if (!origIsObject) {
                delete merged[k];
              }
            } else {
              // origIsObject true. do nothing
            }
          }
        }
        // Assign merged object back
        curr[lastKey] = merged;
      } else {
        // If either original or edited is not a plain object (primitive or array),
        // treat edit as a full replacement.
        curr[lastKey] = parsedEdit;
      }
    }

    // Stringify, validate, save
    const newContents = JSON.stringify(newJson, null, 2);
    await contentToJson(newContents, getFormat());
    setContents({ contents: newContents, hasChanges: true });

    setEditMode(false);
    setEditValue("");
    onClose();
  } catch (err: any) {
    const message = typeof err === "string" ? err : err?.message ?? "Failed to apply edit";
    toast.error(message);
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
            <Flex gap="xs">
              {!editMode && (
                <Button size="xs" variant="outline" onClick={handleStartEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {!editMode && (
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

          {editMode && (
            <ScrollArea.Autosize mah={350} maw={600}>
              <Flex justify="flex-end" gap="xs" style={{ marginBottom: 12 }}>
                <Button 
                  size="xs"
                  variant="filled"
                  color="green"
                  onClick={handleSaveEdit}
                >
                  Save
                </Button>
                <Button size="xs" variant="default" onClick={handleCancelEdit}>
                  Cancel
                </Button>
              </Flex>
              <Textarea
                minRows={12}
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                styles={{ 
                  input: { 
                    fontFamily: "monospace", 
                    fontSize: 13,
                    minHeight: "125px",
                    padding: "12px"
                  } 
                }}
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
