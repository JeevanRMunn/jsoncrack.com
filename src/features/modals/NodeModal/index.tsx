import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import { modify, applyEdits } from "jsonc-parser";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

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
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  const [editedText, setEditedText] = React.useState<string>("");

  React.useEffect(() => {
    // reset editing state when node or modal changes
    setEditing(false);
    setEditedText("");
  }, [nodeData, opened]);

  const handleEdit = () => {
    // Pre-fill editor with only immediate primitive fields (so nested subtrees are not exposed)
    setEditedText(normalizeNodeData(nodeData?.text ?? []));
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setEditedText("");
  };

  const handleSave = () => {
    if (!nodeData || !nodeData.path) return;

    try {
      // parse edited content as JSON fragment — prefer object for immediate fields
      const parsed = JSON.parse(editedText);

      // We'll apply edits per-key to avoid replacing the whole subtree
      let currentJson = json;
      const formattingOptions = { insertSpaces: true, tabSize: 2 } as any;

      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        // Update only provided keys on the target object
        for (const key of Object.keys(parsed)) {
          const pathToKey = [...(nodeData.path ?? []), key] as any;
          const edits = modify(currentJson, pathToKey, parsed[key], { formattingOptions });
          currentJson = applyEdits(currentJson, edits);
        }
      } else {
        // Primitive or array — replace the node value directly
        const edits = modify(currentJson, nodeData.path as any, parsed, { formattingOptions });
        currentJson = applyEdits(currentJson, edits);
      }

      setJson(currentJson);
      // update left editor contents so UI stays in sync
      try {
        setContents({ contents: currentJson, hasChanges: false, skipUpdate: true });
        useFile.setState({ contents: currentJson, hasChanges: false });
      } catch (e) {
        // ignore errors from updating editor contents
      }
      setEditing(false);
      setEditedText("");
      onClose();
    } catch (err) {
      // If parse fails, don't apply changes — could show validation in future
      // For now, just console.error and keep editing mode
      // eslint-disable-next-line no-console
      console.error("Failed to save node edit:", err);
      return;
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
            <Flex gap="xs" align="center">
              {!editing ? (
                <Button size="xs" variant="outline" onClick={handleEdit}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="blue" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="subtle" onClick={handleCancel}>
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
                maxRows={12}
                value={editedText}
                onChange={ev => setEditedText(ev.currentTarget.value)}
                autosize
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
