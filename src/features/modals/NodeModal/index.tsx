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
  Textarea,
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { coerceInputValue, updateJsonAtPath } from "../../../lib/utils/jsonMutator";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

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
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("{}");

  React.useEffect(() => {
    if (nodeData) {
      setDraft(normalizeNodeData(nodeData.text));
    }
  }, [nodeData]);

  const handleEdit = () => setIsEditing(true);
  const handleCancel = () => {
    setIsEditing(false);
    if (nodeData) setDraft(normalizeNodeData(nodeData.text));
  };

  const applyPrimitiveUpdate = (json: string, path: NodeData["path"], value: unknown) => {
    return updateJsonAtPath(json, path ?? [], value);
  };

  const handleSave = () => {
    if (!nodeData) return;
    const currentJson = getJson();
    let updatedJson = currentJson;

    // Primitive node (single value, no key)
    if (nodeData.text.length === 1 && !nodeData.text[0].key) {
      const originalType = nodeData.text[0].type as string | undefined;
      const coerced = coerceInputValue(draft, originalType);
      updatedJson = applyPrimitiveUpdate(currentJson, nodeData.path ?? [], coerced);
    } else {
      // Object-like node: only primitive children displayed
      try {
        const editedObj = JSON.parse(draft || "{}");
        // Update each primitive key individually to avoid overwriting nested objects/arrays
        Object.entries(editedObj).forEach(([k, v]) => {
          const originalRow = nodeData.text.find(r => r.key === k);
          if (!originalRow) return; // ignore newly added keys for now
          if (originalRow.type === "object" || originalRow.type === "array") return; // skip containers
          const coerced = coerceInputValue(String(v), originalRow.type);
          updatedJson = updateJsonAtPath(updatedJson, [...(nodeData.path ?? []), k], coerced);
        });
      } catch (e) {
        console.warn("Failed to parse edited content", e);
        return; // Do not close editing if invalid JSON
      }
    }

    setContents({ contents: updatedJson });
    setIsEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            {!isEditing ? (
              <Group gap={4}>
                <Button size="xs" variant="default" onClick={handleEdit}>
                  Edit
                </Button>
                <CloseButton onClick={onClose} />
              </Group>
            ) : (
              <Group gap={4}>
                <Button size="xs" color="green" onClick={handleSave}>
                  Save
                </Button>
                <Button size="xs" variant="default" onClick={handleCancel}>
                  Cancel
                </Button>
                <CloseButton onClick={onClose} />
              </Group>
            )}
          </Flex>
          {isEditing ? (
            <Textarea
              autosize
              minRows={6}
              maxRows={12}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
            />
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
