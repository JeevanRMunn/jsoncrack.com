import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";



// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);

  const [editing, setEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    // reset editing state when modal opens/closes or selected node changes
    setEditing(false);
    setError(null);
    setEditValue("");
  }, [opened, nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {!editing && (
                <Button size="xs" variant="outline" onClick={() => {
                  // enter edit mode and populate editValue
                  setError(null);
                  const current = normalizeNodeData(nodeData?.text ?? []);
                  setEditValue(current);
                  setEditing(true);
                }}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </div>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <Stack>
                <Textarea
                  minRows={4}
                  value={editValue}
                  onChange={e => setEditValue(e.currentTarget.value)}
                  autosize
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <Button size="xs" onClick={() => {
                    // Save handler
                    setError(null);
                    try {
                      const originalJson = useJson.getState().getJson();
                      const updated = applyEditsToJsonString(originalJson, nodeData?.path, normalizeNodeData(nodeData?.text ?? []), editValue);

                      // update via the selector-bound setter (keeps local component behavior)
                      setJson(updated);

                      // also update the zustand store directly to ensure all consumers
                      // (including the left editor) receive the change immediately
                      useJson.getState().setJson(updated);

                      // ensure the left-side text editor is updated
                      // TextEditor.setContents expects an object { contents, skipUpdate }
                      useFile.getState().setContents({ contents: updated, skipUpdate: true });

                      setEditing(false);
                      onClose();
                    } catch (e: any) {
                      setError(e?.message || String(e));
                    }
                  }}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => {
                    setEditing(false);
                    setError(null);
                    setEditValue("");
                  }}>
                    Cancel
                  </Button>
                </div>
                {error && <Text color="red" fz="xs">{error}</Text>}
              </Stack>
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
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

// Helper: produce editable string from nodeRows (same as previous normalizeNodeData but kept for clarity)
function normalizeNodeData(nodeRows: NodeData["text"]) {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: any = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
}

// Helper: apply edits to original JSON string and return new JSON string
function applyEditsToJsonString(originalJson: string, path: NodeData["path"] | undefined, currentRepresentation: string, editedText: string) {
  // Parse original
  let root: any;
  try {
    root = JSON.parse(originalJson);
  } catch (e) {
    throw new Error("Original JSON is invalid and cannot be edited");
  }

  const getTarget = (p?: NodeData["path"]) => {
    if (!p || p.length === 0) return { parent: null, key: null, target: root };
    let parent = root;
    for (let i = 0; i < p.length - 1; i++) {
      parent = parent[p[i] as any];
    }
    const last = p[p.length - 1] as any;
    return { parent, key: last, target: parent[last] };
  };

  const { parent, key, target } = getTarget(path);

  // If currentRepresentation is a single primitive (no keys), we replace the node itself
  const isPrimitiveRepresentation = currentRepresentation.trim().length > 0 && !currentRepresentation.trim().startsWith("{");

  if (isPrimitiveRepresentation) {
    // interpret editedText as primitive: try number, boolean, null, otherwise treat as string
    let parsed: any;
    const t = editedText.trim();
    if (t === "null") parsed = null;
    else if (t === "true") parsed = true;
    else if (t === "false") parsed = false;
    else if (!Number.isNaN(Number(t)) && t !== "") parsed = Number(t);
    else parsed = t;

    if (parent === null) {
      // root primitive
      root = parsed;
    } else {
      parent[key as any] = parsed;
    }
  } else {
    // editedText should be a JSON object string mapping primitive keys to values
    let parsedObj: any;
    try {
      parsedObj = JSON.parse(editedText);
    } catch (e) {
      throw new Error("Edited content is not valid JSON");
    }

    // target should be an object; if key is null, target is root
    const destination = parent === null ? root : parent[key as any];
    if (typeof destination !== "object" || destination === null) {
      throw new Error("Target node is not an object to apply properties to");
    }

    // Apply parsedObj keys to destination
    Object.keys(parsedObj).forEach(k => {
      destination[k] = parsedObj[k];
    });
  }

  return JSON.stringify(root, null, 2);
}
