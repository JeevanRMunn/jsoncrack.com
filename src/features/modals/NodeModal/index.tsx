import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import { modify, applyEdits } from "jsonc-parser";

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
  const setJson = useJson(state => state.setJson);
  const setSelectedNode = useGraph(state => state.setSelectedNode);

  const [editing, setEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState<string>("{}");

  React.useEffect(() => {
    setEditing(false);
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData, opened]);

  const handleStartEdit = () => {
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
    setEditing(true);
  };

  const coerceValue = (raw: string) => {
    const t = raw?.trim();
    if (!t) return raw;
    try {
      return JSON.parse(t);
    } catch (e) {
      if (t === "null") return null;
      if (t === "true") return true;
      if (t === "false") return false;
      const num = Number(t);
      if (!Number.isNaN(num) && /^-?\d+(?:\.\d+)?$/.test(t)) return num;
      // fallback to string (strip optional surrounding quotes)
      return t.replace(/^"|"$/g, "");
    }
  };

  const handleSave = () => {
    if (!nodeData) return;

    const oldJson = useJson.getState().getJson();
    let value: any;
    try {
      value = coerceValue(editedContent);
    } catch (e) {
      // fallback alert on parse error
      // eslint-disable-next-line no-alert
      alert("Invalid JSON content");
      return;
    }

    try {
      const path = nodeData.path ?? [];
      const edits = modify(oldJson, path, value, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      const newJson = applyEdits(oldJson, edits);
      setJson(newJson);
      // clear local editing state and close modal
      setEditing(false);
      setSelectedNode(nodeData);
      onClose?.();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      // eslint-disable-next-line no-alert
      alert("Failed to save node content");
    }
  };

  const handleCancel = () => {
    setEditing(false);
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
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
                <Button size="xs" variant="outline" onClick={handleStartEdit}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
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
              <Textarea
                minRows={6}
                maw={600}
                miw={350}
                value={editedContent}
                onChange={e => setEditedContent(e.currentTarget.value)}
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
