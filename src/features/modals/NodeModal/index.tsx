import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { contentToJson } from "../../../lib/utils/jsonAdapter";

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

// Try to coerce a string input into a sensible JS value (number, boolean, null, object) when possible
const tryParseValue = (value: any) => {
  if (value === null) return null;
  if (typeof value !== "string") return value;
  const v = value.trim();
  if (v === "null") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  if (v !== "" && !Number.isNaN(Number(v))) return Number(v);
  try {
    return JSON.parse(v);
  } catch (e) {
    return value;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<string, any>>({});
  const nodeData = useGraph(state => state.selectedNode);

  // Initialize/refresh editedValues when nodeData changes
  React.useEffect(() => {
    if (nodeData?.text) {
      const values: Record<string, any> = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object" && row.key) {
          values[row.key] = row.value;
        }
      });
      setEditedValues(values);
    }
  }, [nodeData?.id, nodeData?.text]);

  const handleValueChange = (key: string, value: any) => {
    setEditedValues(prev => ({ ...prev, [key]: value }));
  };

  const handleCancel = () => {
    // Reset editedValues to current node data on cancel
    if (nodeData?.text) {
      const values: Record<string, any> = {};
      nodeData.text.forEach(row => {
        if (row.type !== "array" && row.type !== "object" && row.key) {
          values[row.key] = row.value;
        }
      });
      setEditedValues(values);
    }
    setIsEditMode(false);
  };

  // When entering edit mode, ensure the graph/node state is fully synced with
  // the latest left-editor contents (which may be debounced). We read the
  // current file contents, convert to JSON, force-update useJson and the
  // graph, then re-select the corresponding node so the modal edits operate
  // on the freshest data.
  const handleEnterEditMode = async () => {
    try {
      const fileState = useFile.getState();
      // Convert the editor contents to a JSON object using the same adapter
      // that the file store uses.
      const jsonObj = await contentToJson(fileState.contents, fileState.format);
      const updatedJson = JSON.stringify(jsonObj, null, 2);

      // Immediately set canonical JSON and regenerate the graph synchronously.
      useJson.setState({ json: updatedJson });
      useGraph.getState().setGraph(updatedJson);

      // Re-select the node corresponding to the previously selected path/id
      const prevPath = nodeData?.path;
      const prevId = nodeData?.id;
      const allNodes = useGraph.getState().nodes;
      const newSelected = allNodes.find(n => {
        try {
          if (prevPath && n.path) return JSON.stringify(n.path) === JSON.stringify(prevPath);
        } catch (e) {
          /* ignore */
        }
        return prevId ? n.id === prevId : false;
      });

      if (newSelected) useGraph.getState().setSelectedNode(newSelected);

      // Now enter edit mode — nodeData (via hook) will reflect the refreshed node
      setIsEditMode(true);
    } catch (e) {
      console.error("Failed to sync before entering edit mode:", e);
      // fallback: still open edit mode with whatever we have
      setIsEditMode(true);
    }
  };

  const handleSave = () => {
    // Apply changes to the nodeData
    if (nodeData?.text) {
      nodeData.text.forEach(row => {
        if (row.key && editedValues[row.key] !== undefined) {
          row.value = editedValues[row.key];
        }
      });
    }

    // Update the main JSON with the edited node data
    try {
      const currentJson = JSON.parse(useJson.getState().json);
      const path = nodeData?.path || [];

      // Helper to walk to the target referenced by path.
      const getTargetAtPath = (root: any, p: any[]) => {
        let cur = root;
        for (let i = 0; i < p.length; i++) {
          if (cur == null) return undefined;
          cur = cur[p[i]];
        }
        return cur;
      };

      // Merge edited values into the target object at path.
      if (path.length > 0) {
        const targetParent = getTargetAtPath(currentJson, path.slice(0, -1));
        const lastKey = path[path.length - 1];
        if (targetParent && typeof targetParent[lastKey] === "object" && targetParent[lastKey] !== null) {
          Object.entries(editedValues).forEach(([key, value]) => {
            targetParent[lastKey][key] = value;
          });
        } else if (targetParent && (typeof targetParent[lastKey] !== "object" || targetParent[lastKey] == null)) {
          // If the target is a primitive (text node), replace it if there's a single unnamed edited value
          const editedKeys = Object.keys(editedValues);
          if (editedKeys.length === 1) {
            const val = editedValues[editedKeys[0]];
            targetParent[lastKey] = tryParseValue(val);
          }
        }
      } else {
        // Root level object update (merge)
        Object.entries(editedValues).forEach(([key, value]) => {
          currentJson[key] = value;
        });
      }

  // Update the JSON state and file content. Use skipUpdate so the file
  // store's debounced update doesn't cause another reparse/race — we
  // already regenerate the graph immediately below.
  const updatedJson = JSON.stringify(currentJson, null, 2);
  useJson.setState({ json: updatedJson });
  useFile.getState().setContents({ contents: updatedJson, hasChanges: true, skipUpdate: true });

      // Regenerate the graph with the updated JSON
      // capture identifying info to re-select the same node after rebuild
      const prevPath = nodeData?.path;
      const prevId = nodeData?.id;

      // Regenerate graph synchronously from the updated JSON and re-select the
      // corresponding node by path or id. Since ids are now stable (path-based),
      // re-selection should work immediately.
      useGraph.getState().setGraph(updatedJson);
      const allNodes = useGraph.getState().nodes;
      const newSelected = allNodes.find(n => {
        try {
          if (prevPath && n.path) return JSON.stringify(n.path) === JSON.stringify(prevPath);
        } catch (e) {
          /* ignore */
        }
        return prevId ? n.id === prevId : false;
      });

      if (newSelected) useGraph.getState().setSelectedNode(newSelected);
    } catch (e) {
      console.error("Failed to save node edits:", e);
    }

    setIsEditMode(false);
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
              {isEditMode ? (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" color="blue" onClick={() => handleEnterEditMode()}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditMode ? (
              <Stack gap="xs" maw={600}>
                {nodeData?.text?.map(row => {
                  if (row.type !== "array" && row.type !== "object" && row.key) {
                    return (
                      <Group key={row.key} align="flex-end" gap="xs">
                        <TextInput
                          label={row.key}
                          value={String(editedValues[row.key] ?? row.value ?? "")}
                          onChange={e => handleValueChange(row.key!, e.currentTarget.value)}
                          flex={1}
                        />
                      </Group>
                    );
                  }
                  return null;
                })}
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
