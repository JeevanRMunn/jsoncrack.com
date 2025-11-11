import React from "react";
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
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import useConfig from "../../../store/useConfig";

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
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editorValue, setEditorValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  // initialize editor value when modal opens or node changes
  React.useEffect(() => {
    setIsEditing(false);
    setError(null);
    setEditorValue(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData?.id, opened]);

  const setContents = useFile(state => state.setContents);
  const liveTransformEnabled = useConfig(state => state.liveTransformEnabled);

  const saveEdits = React.useCallback(() => {
    if (!nodeData) return;
    const originalJson = getJson();
    let parsedRoot: any;
    try {
      parsedRoot = originalJson ? JSON.parse(originalJson) : {};
    } catch (e) {
      setError("Failed to parse original JSON");
      return;
    }

    try {
      // If single scalar value (no key), try to intelligently coerce value
      const singleRow = nodeData.text && nodeData.text.length === 1 ? nodeData.text[0] : null;
      if (singleRow && !singleRow.key) {
        let newValue: any;
        try {
          newValue = JSON.parse(editorValue);
        } catch (e) {
          // fallback: treat as raw string for string types
          if (singleRow.type === "string") newValue = editorValue;
          else if (singleRow.type === "number") newValue = Number(editorValue);
          else if (singleRow.type === "boolean") newValue = editorValue === "true";
          else if (singleRow.type === "null") newValue = null;
          else newValue = editorValue;
        }

        // set value at path
        const path = nodeData.path ?? [];
        if (!path || path.length === 0) {
          // root primitive
          const newJsonStr = JSON.stringify(newValue, null, 2);
          setJson(newJsonStr);
          // update editor contents (don't retrigger graph parse)
          setContents({ contents: newJsonStr, hasChanges: false, skipUpdate: true });
        } else {
          // traverse to parent and set last segment
          const parent = path.slice(0, -1).reduce((acc: any, seg: any) => acc[seg], parsedRoot);
          const last = path[path.length - 1];
          if (Array.isArray(parent)) parent[Number(last)] = newValue;
          else parent[last] = newValue;
          const newJsonStr = JSON.stringify(parsedRoot, null, 2);
          setJson(newJsonStr);
          setContents({ contents: newJsonStr, hasChanges: false, skipUpdate: true });
        }
      } else {
        // editing an object-like node: expect JSON object in editor
        const parsedEdit = JSON.parse(editorValue);
        const path = nodeData.path ?? [];
        // find target object (if path empty, target is root)
        const target = path.reduce((acc: any, seg: any) => acc[seg], parsedRoot);
        if (typeof target !== "object" || target === null) {
          setError("Target node is not an object to merge properties into");
          return;
        }

        Object.keys(parsedEdit).forEach(k => {
          target[k] = parsedEdit[k];
        });

        const newJsonStr = JSON.stringify(parsedRoot, null, 2);
        setJson(newJsonStr);
        setContents({ contents: newJsonStr, hasChanges: false, skipUpdate: true });
      }

      setIsEditing(false);
      setError(null);
      onClose?.();
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }, [editorValue, getJson, nodeData, onClose, setJson]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs">
              {isEditing ? (
                <>
                  <Button size="xs" color="green" onClick={saveEdits}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={() => setIsEditing(true)} disabled={!nodeData}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                minRows={6}
                maw={600}
                miw={350}
                value={editorValue}
                onChange={e => setEditorValue(e.currentTarget.value)}
              />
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
        {error ? <Text color="red" fz="xs">{error}</Text> : null}
      </Stack>
    </Modal>
  );
};
