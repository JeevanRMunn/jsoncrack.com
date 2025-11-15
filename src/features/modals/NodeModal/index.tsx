import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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
  const {
    editingNodeId,
    editingValue,
    startEditingNode,
    cancelEditingNode,
    setEditingValue,
    saveEditingNodeValue,
  } = useGraph();

  // Use node id for modal editing
  const isEditing = editingNodeId === nodeData?.id;

  // Get normalized JSON string for Content
  const normalizedContent = normalizeNodeData(nodeData?.text ?? []);

  // Start editing with normalized JSON
  const handleEdit = () => {
    startEditingNode(nodeData.id, null, normalizedContent);
  };

  // Save and immediately exit edit mode, so modal updates with new JSON
  const handleSave = () => {
    saveEditingNodeValue();
    // Wait for zustand update, then exit edit mode (triggers re-render with new selectedNode)
    setTimeout(() => cancelEditingNode(), 0);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <>
                <textarea
                  value={editingValue ?? ""}
                  onChange={e => setEditingValue(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: 150,
                    fontFamily: "monospace",
                    fontSize: 14,
                  }}
                />
                <Group gap="xs" mt={8}>
                  <Button size="xs" onClick={handleSave}>Save</Button>
                  <Button size="xs" variant="light" onClick={cancelEditingNode}>Cancel</Button>
                </Group>
              </>
            ) : (
              <>
                <CodeHighlight
                  code={normalizedContent}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
                <Button
                  size="xs"
                  mt={8}
                  onClick={handleEdit}
                >
                  Edit
                </Button>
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
