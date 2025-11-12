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
  TextInput,
  Group,
} from "@mantine/core";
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
  const updateNode = useGraph(state => state.updateNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedRows, setEditedRows] = React.useState<Record<string | number, string | number>>({});

  React.useEffect(() => {
    if (nodeData && nodeData.text) {
      const initialValues: Record<string | number, string | number> = {};
      nodeData.text.forEach((row, index) => {
        if (row.type !== "array" && row.type !== "object") {
          const key = row.key ?? index;
          initialValues[key] = row.value ?? "";
        }
      });
      setEditedRows(initialValues);
    }
  }, [nodeData, opened]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = () => {
    if (nodeData) {
      const updatedText = nodeData.text.map((row, index) => {
        const key = row.key ?? index;
        if (editedRows.hasOwnProperty(key)) {
          return { ...row, value: editedRows[key] };
        }
        return row;
      });
      updateNode(nodeData.id, { text: updatedText });
      setIsEditing(false);
      onClose();
    }
  };

  const handleCancel = () => {
    if (nodeData && nodeData.text) {
      const initialValues: Record<string | number, string | number> = {};
      nodeData.text.forEach((row, index) => {
        if (row.type !== "array" && row.type !== "object") {
          const key = row.key ?? index;
          initialValues[key] = row.value ?? "";
        }
      });
      setEditedRows(initialValues);
    }
    setIsEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="sm" fw={600}>
            Node Details
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        {isEditing ? (
          <Stack gap="sm">
            {nodeData?.text.map((row, index) => {
              if (row.type === "array" || row.type === "object") return null;

              const key = row.key ?? index;
              const displayKey = row.key ?? `Field ${index}`;

              return (
                <TextInput
                  key={key}
                  label={displayKey}
                  placeholder={`Enter ${displayKey}`}
                  value={editedRows[key] ?? ""}
                  onChange={e => setEditedRows({ ...editedRows, [key]: e.currentTarget.value })}
                />
              );
            })}
            <Group justify="flex-end" gap="xs">
              <Button variant="default" size="xs" onClick={handleCancel}>
                Cancel
              </Button>
              <Button size="xs" onClick={handleSave}>
                Save
              </Button>
            </Group>
          </Stack>
        ) : (
          <>
            <Stack gap="xs">
              <Flex justify="space-between" align="center">
                <Text fz="xs" fw={500}>
                  Content
                </Text>
                <Button variant="subtle" size="xs" onClick={handleEdit}>
                  Edit
                </Button>
              </Flex>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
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
          </>
        )}
      </Stack>
    </Modal>
  );
};
