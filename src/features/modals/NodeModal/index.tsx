import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { NodeType } from "jsonc-parser";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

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

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const updateNode = useJson(state => state.updateNode);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editableContent, setEditableContent] = React.useState(() =>
    normalizeNodeData(nodeData?.text ?? [])
  );

  const handleEdit = () => setIsEditing(true);

  const handleSave = () => {
    try {
      // Parse the editable content to ensure it is valid JSON
      const parsedJson = JSON.parse(editableContent);
      if (nodeData?.path) {
        updateNode(nodeData.path, parsedJson);
      }
      setIsEditing(false);
      handleClose();
    } catch (err) {
      console.error("Invalid JSON:", err);
      alert("Invalid JSON. Please fix the errors and try again.");
    }
  };

  const handleCancel = () => {
    setEditableContent(normalizeNodeData(nodeData?.text ?? [])); // Revert changes
    setIsEditing(false);
  };

  // Update editableContent whenever nodeData changes
  React.useEffect(() => {
    if (nodeData) {
      setEditableContent(normalizeNodeData(nodeData.text ?? []));
    }
  }, [nodeData]);

  const handleClose = () => {
    // Clear Modal state on close
    handleCancel();
    onClose();
  };

  return (
    <Modal size="auto" opened={opened} onClose={handleClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs">
              {isEditing ? (
                <>
                  <Button color="green" size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button color="gray" size="xs" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button color="blue" size="xs" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={editableContent}
                onChange={e => setEditableContent(e.currentTarget.value)}
                autosize
                style={{
                  minWidth: 350,
                  maxWidth: 600,
                }}
                minRows={4}
                maxRows={15}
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
          <CodeHighlight code={jsonPathToString(nodeData?.path)} />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
