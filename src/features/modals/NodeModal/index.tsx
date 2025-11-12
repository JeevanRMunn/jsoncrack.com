import React, { useCallback, useMemo, useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  Group,
  Textarea,
  Tooltip,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  // Primitive single value (string/number/boolean/null) case
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${JSON.stringify(nodeRows[0].value)}`;

  const obj: Record<string, unknown> = {};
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

// Robust setter: given a path (array of segments) replace the target value OR shallow-merge if editedValue is an object and target is object.
const applyNodeEdits = (jsonString: string, path: NodeData["path"], editedValue: any) => {
  try {
    const root = JSON.parse(jsonString);
    if (!path || path.length === 0) {
      // Editing root
      return JSON.stringify(editedValue, null, 2);
    }

    let cursor: any = root;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i];
      cursor = cursor?.[seg as any];
      if (typeof cursor === "undefined") return jsonString; // invalid path
    }

    const last = path[path.length - 1];
    const current = cursor?.[last as any];

    // If both are objects, merge shallow to retain nested objects/arrays
    if (
      current && typeof current === "object" && !Array.isArray(current) && editedValue && typeof editedValue === "object" && !Array.isArray(editedValue)
    ) {
      Object.entries(editedValue).forEach(([k, v]) => {
        // Only overwrite primitive keys or existing primitive values
        if (k in current && (current[k] === null || typeof current[k] !== "object")) {
          current[k] = v;
        }
      });
    } else {
      // Direct replacement (primitive or array/object wholesale)
      cursor[last as any] = editedValue;
    }

    return JSON.stringify(root, null, 2);
  } catch (_) {
    return jsonString; // fail safe
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setFileContents = useFile(state => state.setContents);

  const [isEditing, setIsEditing] = useState(false);
  const initialContent = useMemo(() => normalizeNodeData(nodeData?.text ?? []), [nodeData]);
  const [draft, setDraft] = useState(initialContent);
  const [error, setError] = useState<string | null>(null);

  // Reset draft when node changes
  React.useEffect(() => {
    setDraft(initialContent);
    setError(null);
    setIsEditing(false);
  }, [initialContent]);

  const handleEdit = () => setIsEditing(true);
  const handleCancel = () => {
    setDraft(initialContent);
    setError(null);
    setIsEditing(false);
  };

  const handleSave = useCallback(() => {
    try {
      const editedValue = JSON.parse(draft);
      const updatedJson = applyNodeEdits(json, nodeData?.path ?? [], editedValue);
      if (updatedJson === json) {
        setError("Path not found or no changes applied");
        return;
      }
      // Update editor source of truth so left panel & persistence sync.
      setFileContents({ contents: updatedJson, hasChanges: true });

      // Delay reselection until graph re-parsed
      setTimeout(() => {
        const { nodes } = useGraph.getState();
        const match = nodes.find(n => JSON.stringify(n.path) === JSON.stringify(nodeData?.path));
        if (match) setSelectedNode(match);
      }, 50);

      setIsEditing(false);
      setError(null);
    } catch (e: any) {
      setError(e.message || "Invalid JSON");
    }
  }, [draft, json, nodeData, setSelectedNode, setFileContents]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Group gap={6}>
              <Text fz="xs" fw={500}>
                Content
              </Text>
              {!isEditing && (
                <Tooltip label="Edit node" withArrow>
                  <Button size="xs" variant="light" onClick={handleEdit}>
                    Edit
                  </Button>
                </Tooltip>
              )}
              {isEditing && (
                <Group gap={4}>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                </Group>
              )}
            </Group>
            <CloseButton onClick={onClose} />
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                autosize
                minRows={6}
                value={draft}
                onChange={e => setDraft(e.currentTarget.value)}
                error={error ?? undefined}
                styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
              />
            ) : (
              <CodeHighlight
                code={initialContent}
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
