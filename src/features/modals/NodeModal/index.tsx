import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Group, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;
  const obj: Record<string, unknown> = {};
  nodeRows.forEach(row => {
    if (row.type !== "array" && row.type !== "object" && row.key) obj[row.key] = row.value;
  });
  return JSON.stringify(obj, null, 2);
};

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

const setAtPath = (obj: any, path: (string | number)[], value: any) => {
  if (!path || path.length === 0) return value;
  const last = path[path.length - 1];
  const parent = path.slice(0, -1).reduce((acc: any, seg) => (acc == null ? acc : acc[seg as any]), obj);
  if (parent != null) parent[last as any] = value;
  return obj;
};

const smartParse = (value: string) => {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => {
    setIsEditing(false);
    if (nodeData?.text && nodeData.text.length === 1 && !nodeData.text[0].key) {
      setDraft(String(nodeData.text[0].value ?? ""));
    } else {
      setDraft("");
    }
  }, [nodeData, opened]);

  const handleEdit = () => {
    if (nodeData?.text && nodeData.text.length === 1 && !nodeData.text[0].key) {
      setDraft(String(nodeData.text[0].value ?? ""));
    } else {
      setDraft(normalizeNodeData(nodeData?.text ?? []));
    }
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (nodeData?.text && nodeData.text.length === 1 && !nodeData.text[0].key) {
      setDraft(String(nodeData.text[0].value ?? ""));
    } else {
      setDraft("");
    }
  };

  const handleSave = () => {
    if (!nodeData?.path) {
      setIsEditing(false);
      return;
    }
    try {
      const current = JSON.parse(getJson() || "{}");
      const newValue = smartParse(draft);
      const updated = setAtPath(current, nodeData.path, newValue);
      const next = JSON.stringify(updated, null, 2);
      setJson(next);
      setIsEditing(false);
    } catch (e) {
      console.error("Failed to save edited value:", e);
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>Content</Text>
            <CloseButton onClick={onClose} />
          </Flex>

          {!isEditing ? (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                copyLabel="Copy to clipboard"
                copiedLabel="Copied to clipboard"
                withCopyButton
              />
            </ScrollArea.Autosize>
          ) : (
            <Textarea
              autosize
              minRows={4}
              maxRows={12}
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              styles={{ input: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" } }}
            />
          )}

          <Text fz="xs" fw={500}>JSON Path</Text>
          <ScrollArea.Autosize mah={250} maw={600}>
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

        {!isEditing ? (
          <Group justify="flex-end">
            <Button variant="default" onClick={handleEdit}>Edit</Button>
          </Group>
        ) : (
          <Group justify="space-between">
            <Button variant="default" onClick={handleCancel}>Cancel</Button>
            <Button onClick={handleSave}>Save</Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
