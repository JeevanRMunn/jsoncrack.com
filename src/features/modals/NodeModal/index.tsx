import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, ActionIcon, Alert } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"] | undefined): string => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return String(nodeRows[0].value ?? "");

  const obj: Record<string, any> = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object" && row.key) {
      // if (row.key) obj[row.key] = row.value;
      obj[row.key] = row.value;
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

// deep merge objects
const deepMerge = (target: any, source: any): any => {
  if (Array.isArray(target)) return [...source];
  if (typeof target !== "object" || target === null) return source;

  const out = { ...target };
  Object.keys(source).forEach((key) => {
    const src = source[key];
    const dst = out[key];
    if (
      typeof dst === "object" &&
      dst !== null &&
      !Array.isArray(dst) &&
      typeof src === "object" &&
      src !== null &&
      !Array.isArray(src)
    ) {
      out[key] = deepMerge(dst, src);
    } else {
      out[key] = src;
    }
  });
  return out;
};

// set value at path with merge
const setValueAtPath = (root: any, path: NodeData["path"], value: any): any => {
  if (!path || path.length === 0) return value;

  const clone = structuredClone(root);
  let cur = clone;

  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i];
    if (cur[seg] === undefined) {
      cur[seg] = typeof path[i + 1] === "number" ? [] : {};
    }
    cur = cur[seg];
  }

  const last = path[path.length - 1];
  const existing = cur[last];

  if (
    existing != null &&
    typeof existing === "object" &&
    !Array.isArray(existing) &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    cur[last] = deepMerge(existing, value);
  } else {
    cur[last] = value;
  }

  return clone;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const { setContents } = useFile(state => ({ setContents: state.setContents }));
  const getJson = useJson(state => state.getJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const original = React.useMemo(() => normalizeNodeData(nodeData?.text), [nodeData?.text]);

  // reset on open
  React.useEffect(() => {
    if (opened && nodeData) {
      setEditValue(original);
      setIsEditing(false);
      setError(null);
    }
  }, [nodeData, opened, original]);

  // validation
  React.useEffect(() => {
    if (!isEditing) return;
    setError(null);
    const trimmed = editValue.trim();
    if (!trimmed) return;

    try {
      JSON.parse(trimmed);
    } catch {
      // Allow primitives
      if (
        /^\d+$/.test(trimmed) ||
        trimmed === "true" ||
        trimmed === "false" ||
        trimmed === "null" ||
        trimmed.startsWith('"')
      ) {
        return;
      }
      setError("Invalid JSON");
    }
  }, [editValue, isEditing]);

  const handleSave = async () => {
    if (!nodeData?.path) return;

    let parsed: any;
    const trimmed = editValue.trim();

    try {
      parsed = JSON.parse(trimmed);
    } catch {
      if (/^\d+$/.test(trimmed)) parsed = Number(trimmed);
      else if (trimmed === "true") parsed = true;
      else if (trimmed === "false") parsed = false;
      else if (trimmed === "null") parsed = null;
      else parsed = trimmed;
    }

    try {
      const root = JSON.parse(getJson());
      const updated = setValueAtPath(root, nodeData.path, parsed);
      const jsonStr = JSON.stringify(updated, null, 2);

      await setContents({ contents: jsonStr });

      // re-select node
      setTimeout(() => {
        const nodes = useGraph.getState().nodes;
        const match = nodes.find((n) => JSON.stringify(n.path) === JSON.stringify(nodeData.path));
        if (match) setSelectedNode(match);
      }, 300);

      setIsEditing(false);
      onClose?.();
    } catch (err: any) {
      setError(`Save failed: ${err.message}`);
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>Content</Text>
            <Flex gap="xs" align="center">
              {isEditing ? (
                <>
                  <Button size="xs" onClick={handleSave} disabled={!!error}>
                    Save
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={() => {
                      setEditValue(original);
                      setIsEditing(false);
                      setError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" variant="outline" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={280} maw={600}>
            {isEditing ? (
              <Stack gap="xs">
                <Textarea
                  value={editValue}
                  onChange={(e) => setEditValue(e.currentTarget.value)}
                  minRows={8}
                  placeholder="Enter JSON or primitive (string, number, boolean, null)"
                  styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
                  error={!!error}
                />
                {error && (
                  <Alert color="red" title="Invalid input" withCloseButton={false}>
                    {error}
                  </Alert>
                )}
              </Stack>
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                language="json"
                withCopyButton
                miw={350}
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
