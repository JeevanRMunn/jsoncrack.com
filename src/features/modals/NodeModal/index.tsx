import React from "react";
import { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput, Textarea } from "@mantine/core";
import toast from "react-hot-toast";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData, NodeRow } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
// Note: editing UI uses text inputs for primitive fields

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
  const updateNodeAtPath = useJson(state => state.updateNodeAtPath);
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);

  const [isEditMode, setIsEditMode] = useState(false);
  const [editedRows, setEditedRows] = useState<NodeRow[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (opened && nodeData) {
      setEditedRows(nodeData.text.map(r => ({ ...r })));
      // initialize editedRows only (text inputs will render primitive fields)
      setIsEditMode(false);
    }
  }, [opened, nodeData]);

  const handleEditClick = () => {
    // Don't reset editedRows; use the current state which reflects saved edits
    setIsEditMode(true);
  };

  const handleCancel = () => {
    setEditedRows(nodeData?.text.map(r => ({ ...r })) ?? []);
    setIsEditMode(false);
  };

  const handleSave = async () => {
    if (!nodeData) return;
    setIsSaving(true);
    try {
      // If the node represents an object (not a primitive), treat editJson as the edited content
      const isPrimitive = editedRows.length === 1 && !editedRows[0].key;
      if (!isPrimitive) {
        // Build rows from editedRows restricted to primitive fields only
        const rows = editedRows.filter(r => r.key && r.type !== "object" && r.type !== "array");
        const updatedJson = updateNodeAtPath(nodeData.path, rows) as any;
        // Also update the main file contents
        setContents({ contents: updatedJson, hasChanges: true, skipUpdate: false });
      } else {
        // Basic validation for numbers
        for (const r of editedRows) {
          if (r.type === "number" && r.value !== null && String(r.value).trim() !== "" && isNaN(Number(String(r.value)))) {
            throw new Error(`Invalid number for key ${r.key ?? "(value)"}`);
          }
        }

        // Call store method to update JSON at path for primitive
        const updatedJson = updateNodeAtPath(nodeData.path, editedRows) as any;
        // Also update the main file contents
        setContents({ contents: updatedJson, hasChanges: true, skipUpdate: false });
      }
      setIsEditMode(false);
      // Use the editedRows as-is for display since they reflect what was just saved
      // No need to refresh from graph store; the user's edits are the source of truth for display
      toast.success("Node updated");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to update node");
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangeRow = (index: number, value: string) => {
    setEditedRows(prev => {
      const next = prev.slice();
      next[index] = { ...next[index], value };
      return next;
    });
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs">
              {isEditMode ? (
                <>
                  <Button size="xs" onClick={handleSave} loading={isSaving}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button size="xs" onClick={handleEditClick}>
                    Edit
                  </Button>
                  <CloseButton onClick={onClose} />
                </>
              )}
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditMode ? (
              <CodeHighlight
                code={normalizeNodeData(editedRows)}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Stack gap="xs" miw={350} maw={600}>
                {editedRows.length === 1 && !editedRows[0].key ? (
                  <Textarea
                    value={String(editedRows[0].value ?? "")}
                    onChange={e => handleChangeRow(0, e.currentTarget.value)}
                    minRows={3}
                  />
                ) : (
                  editedRows
                    .filter(row => row.type !== "object" && row.type !== "array")
                    .map((row, idx) => (
                      <TextInput
                        key={idx}
                        label={row.key ?? "value"}
                        value={row.value === null ? "" : String(row.value)}
                        onChange={e => handleChangeRow(idx, e.currentTarget.value)}
                      />
                    ))
                )}
              </Stack>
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
