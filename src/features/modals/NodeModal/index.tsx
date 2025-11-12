import React, { useState, useCallback, useMemo } from "react";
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
import { updateJsonByPath } from "../../../lib/utils/updateJsonByPath";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData, NodeRow } from "../../../types/graph";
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

// Get editable fields (exclude arrays and objects)
const getEditableFields = (nodeRows: NodeData["text"]): NodeRow[] => {
  return nodeRows?.filter(row => row.type !== "array" && row.type !== "object") ?? [];
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedValues, setEditedValues] = useState<
    Record<string, string | number | boolean | null>
  >({});

  // Initialize edited values from original node data
  const initialEditValues = useMemo(() => {
    if (!nodeData) return {};
    const editableFields = getEditableFields(nodeData.text);
    const initial: Record<string, string | number | boolean | null> = {};
    editableFields.forEach(field => {
      if (field.key) {
        initial[field.key] = field.value ?? null;
      }
    });
    return initial;
  }, [nodeData]);

  // Reset edited values when modal opens/closes or nodeData changes
  React.useEffect(() => {
    if (opened && nodeData) {
      setEditedValues(initialEditValues);
    } else {
      setIsEditMode(false);
      setEditedValues({});
    }
  }, [opened, nodeData, initialEditValues]);

  const handleEditClick = useCallback(() => {
    setIsEditMode(true);
  }, []);

  const handleInputChange = useCallback((key: string, value: string | number | boolean | null) => {
    setEditedValues(prev => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!nodeData) return;

    try {
      const currentJson = useJson.getState().json;
      const updatedJson = updateJsonByPath(currentJson, nodeData.path, editedValues);

      // Update contents through useFile which will trigger graph re-render
      useFile.getState().setContents({ contents: updatedJson, hasChanges: true });

      // Close modal and reset edit mode
      setIsEditMode(false);
      setEditedValues({});
      onClose();
    } catch (error) {
      console.error("Failed to save changes:", error);
    }
  }, [nodeData, editedValues, onClose]);

  const handleCancel = useCallback(() => {
    setIsEditMode(false);
    setEditedValues(initialEditValues);
  }, [initialEditValues]);

  const editableFields = useMemo(() => getEditableFields(nodeData?.text ?? []), [nodeData]);
  const hasEditableFields = editableFields.length > 0;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs">
              {!isEditMode && hasEditableFields && (
                <Button size="xs" variant="default" onClick={handleEditClick}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {isEditMode && hasEditableFields ? (
            // Edit mode: show input fields
            <Stack gap="sm" p="md" bg="gray.0" style={{ borderRadius: "6px" }}>
              {editableFields.map(field => (
                <Stack key={field.key} gap="xs">
                  <Text fz="xs" fw={500} c="dimmed">
                    {field.key || "value"}
                  </Text>
                  <TextInput
                    placeholder={String(field.value ?? "")}
                    value={String(editedValues[field.key!] ?? "")}
                    onChange={e => handleInputChange(field.key!, e.currentTarget.value)}
                    autoFocus={editableFields[0].key === field.key}
                  />
                </Stack>
              ))}
            </Stack>
          ) : (
            // View mode: show code highlight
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

        {isEditMode && hasEditableFields && (
          <Group grow pt="md">
            <Button color="green" onClick={handleSave}>
              Save
            </Button>
            <Button color="red" variant="default" onClick={handleCancel}>
              Cancel
            </Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
