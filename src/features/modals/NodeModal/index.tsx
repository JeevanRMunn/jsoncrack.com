import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Group, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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

  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");

  // Reset editing state when modal closes
  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  const onEdit = () => {
    // Initialize editValue with current node content
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  };

  const [error, setError] = React.useState<string | null>(null);

  const onSave = () => {
    try {
      // Parse the edited value to validate it's valid JSON
      const parsed = JSON.parse(editValue);

      // Get the current full JSON from the store
      const currentJson = useJson.getState().getJson();
      const currentData = JSON.parse(currentJson);

      // If we have a path, update that specific node
      if (nodeData?.path && nodeData.path.length > 0) {
        let target = currentData;
        // Navigate to the parent of our target node
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          target = target[nodeData.path[i]];
        }
        // Update the value at the final path segment
        const finalKey = nodeData.path[nodeData.path.length - 1];
        target[finalKey] = parsed;
      } else {
        // No path means we're editing the root node
        Object.assign(currentData, parsed);
      }

      const newData = JSON.stringify(currentData, null, 2);

      // Update the full JSON in the store
      useJson.getState().setJson(JSON.stringify(currentData));
      useFile.getState().setContents({contents: newData, hasChanges: true});
      
      setIsEditing(false);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Invalid JSON');
    }
  };

  const onCancel = () => {
    setIsEditing(false);
    setEditValue("");
  };

  return (
    <Modal size="auto" opened={opened} onClose={handleClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="h3" fw={500}>
              Node Content
            </Text>
            <CloseButton onClick={handleClose} />
          </Flex>
          <Flex justify="space-between" align="left">
            <Text fz="xs" fw={500}>
                Content
            </Text>
          
            <Group>
              {!isEditing && <Button size="xs" onClick={onEdit}>Edit</Button>}
              {isEditing && (
                <>
                <Button size="xs" color="green" onClick={onSave}>Save</Button>
                <Button size="xs" color="red" onClick={onCancel}>Cancel</Button>
                </>
              )}
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <>
                <Textarea
                  value={editValue}
                  onChange={(e) => setEditValue(e.currentTarget.value)}
                  minRows={10}
                  styles={{ root: { fontFamily: 'monospace' } }}
                  error={!!error}
                />
                {error && (
                  <Text color="red" size="sm" mt="xs">
                    {error}
                  </Text>
                )}
              </>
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
      </Stack>
    </Modal>
  );
};
