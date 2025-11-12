import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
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
  const setGraph = useGraph(state => state.setGraph);
  const currentJson = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  // local edit state
  const [editing, setEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>(() =>
    normalizeNodeData(nodeData?.text ?? [])
  );
  // displayed value when not editing (kept after save)
  const [displayValue, setDisplayValue] = React.useState<string>(() =>
    normalizeNodeData(nodeData?.text ?? [])
  );

  // sync when a different node opens
  React.useEffect(() => {
    const normalized = normalizeNodeData(nodeData?.text ?? []);
    setEditValue(normalized);
    setDisplayValue(normalized);
    setEditing(false);
  }, [nodeData?.id]);

  const onSave = () => {
    try {
      if (!nodeData || !nodeData.path) {
        console.error("No node selected or path missing");
        return;
      }

      // Parse the edited JSON string
      let parsedEdit: any;
      try {
        parsedEdit = JSON.parse(editValue);
      } catch (parseErr) {
        console.error("Invalid JSON in edit:", parseErr);
        return;
      }

      // Deep clone current JSON
      const updatedJson = JSON.parse(currentJson);

      // Navigate to the node's path and update the value
      let current = updatedJson;
      for (let i = 0; i < nodeData.path.length - 1; i++) {
        current = current[nodeData.path[i]];
      }
      const lastKey = nodeData.path[nodeData.path.length - 1];
      current[lastKey] = parsedEdit;

      // Update the JSON store and re-parse the graph
      const updatedJsonStr = JSON.stringify(updatedJson);
      setJson(updatedJsonStr);
      setGraph(updatedJsonStr);

      setDisplayValue(editValue);
      setEditing(false);
      onClose?.();
    } catch (err) {
      console.error("Failed to update node:", err);
    }
  };

  const onCancelEdit = () => {
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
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
              {editing ? (
                <Group>
                  <Button size="xs" color="blue" onClick={onSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="subtle" onClick={onCancelEdit}>
                    Cancel
                  </Button>
                </Group>
              ) : (
                <Button size="xs" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <Textarea
                minRows={6}
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
              />
            ) : (
              <CodeHighlight
                code={displayValue}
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
// ...existing code...