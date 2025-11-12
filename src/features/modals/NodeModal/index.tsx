import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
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
  const getFileContents = useFile.getState().getContents;
  const setFileContents = useFile.getState().setContents;

  const [editMode, setEditMode] = useState(false);
  const [editText, setEditText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    // reset edit state when modal is opened/closed or selected node changes
    setEditMode(false);
    setErrorText(null);
    setEditText(normalizeNodeData(nodeData?.text ?? []));
  }, [opened, nodeData?.id]);

  // get value at given path
  const getValueAtPath = (root: any, path: NodeData["path"] | undefined) => {
    if (!path || path.length === 0) return root;
    let cur: any = root;
    for (let i = 0; i < path.length; i++) {
      const key = path[i] as string | number;
      if (cur == null) return undefined;
      cur = cur[key as any];
    }
    return cur;
  };

  // set value at path, creating intermediate structures as needed
  const setValueAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
    // if empty path, replace whole root
    if (!path || path.length === 0) return value;

    let cur: any = root;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i] as string | number;
      if (typeof key === "number") {
        if (!Array.isArray(cur)) {
          // convert into array if necessary
          cur[path[i - 1] as any] = [];
          cur = cur[path[i - 1] as any];
        }
        if (typeof cur[key] === "undefined") cur[key] = {};
        cur = cur[key];
      } else {
        if (typeof cur[key] === "undefined") cur[key] = {};
        cur = cur[key];
      }
    }

    const lastKey = path[path.length - 1] as string | number;
    if (typeof lastKey === "number") {
      if (!Array.isArray(cur)) cur = [] as any;
      cur[lastKey] = value;
    } else {
      cur[lastKey] = value;
    }

    return root;
  };

  // deep merge b into a and return a (non-destructive for primitives)
  const deepMerge = (a: any, b: any) => {
    if (a === null || typeof a !== "object") return b;
    if (b === null || typeof b !== "object") return b;
    if (Array.isArray(a) || Array.isArray(b)) {
      // replace arrays entirely
      return b;
    }
    const out = { ...a };
    Object.keys(b).forEach(key => {
      if (key in a) out[key] = deepMerge(a[key], b[key]);
      else out[key] = b[key];
    });
    return out;
  };

  const onEditClick = () => {
    setErrorText(null);
    setEditMode(true);
    setEditText(normalizeNodeData(nodeData?.text ?? []));
  };

  const onCancelClick = () => {
    setErrorText(null);
    setEditMode(false);
    setEditText(normalizeNodeData(nodeData?.text ?? []));
  };

  const onSaveClick = async () => {
    if (!nodeData) return;
    if (!nodeData.path) {
      setErrorText("Node path missing - cannot save");
      return;
    }

    try {
      const parsedValue = JSON.parse(editText);

      const contents = getFileContents();
      let rootObj: any;
      try {
        rootObj = JSON.parse(contents);
      } catch (err: any) {
        setErrorText("Left editor contains invalid JSON");
        toast.error("Left editor contains invalid JSON");
        return;
      }

      let newRoot: any;
      // if path empty (root), and both are objects, merge; otherwise replace
      if (!nodeData.path || nodeData.path.length === 0) {
        if (rootObj && typeof rootObj === "object" && parsedValue && typeof parsedValue === "object") {
          newRoot = deepMerge(rootObj, parsedValue);
        } else {
          newRoot = parsedValue;
        }
      } else {
        const existing = getValueAtPath(rootObj, nodeData.path);
        if (existing && typeof existing === "object" && parsedValue && typeof parsedValue === "object") {
          const merged = deepMerge(existing, parsedValue);
          newRoot = setValueAtPath(rootObj, nodeData.path, merged);
        } else {
          newRoot = setValueAtPath(rootObj, nodeData.path, parsedValue);
        }
      }

      const newJsonStr = JSON.stringify(newRoot, null, 2);

      // update visualizer immediately
      useGraph.getState().setGraph(newJsonStr);

      // persist to left editor
      await setFileContents({ contents: newJsonStr, hasChanges: true });

      // re-select node by path so modal shows updated node
      const nodes = useGraph.getState().nodes;
      const found = nodes.find(n => JSON.stringify(n.path) === JSON.stringify(nodeData.path));
      if (found) useGraph.getState().setSelectedNode(found);

      setEditMode(false);
      setErrorText(null);
      toast.success("Node updated");
    } catch (err: any) {
      const msg = err?.message ?? "Invalid JSON";
      setErrorText(msg);
      toast.error("Invalid JSON: " + msg);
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
            <Group>
              {!editMode && (
                <Button size="xs" variant="outline" onClick={onEditClick} aria-label="Edit node">
                  Edit
                </Button>
              )}

              {editMode && (
                <>
                  <Button size="xs" color="green" onClick={onSaveClick} aria-label="Save node">
                    Save
                  </Button>
                  <Button size="xs" color="red" onClick={onCancelClick} aria-label="Cancel edit">
                    Cancel
                  </Button>
                </>
              )}

              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!editMode ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <>
                <Textarea
                  value={editText}
                  onChange={e => {
                    setEditText(e.currentTarget.value);
                    setErrorText(null);
                  }}
                  minRows={6}
                  maxRows={20}
                />
                {errorText && (
                  <Text fz="xs" color="red">
                    {errorText}
                  </Text>
                )}
              </>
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
