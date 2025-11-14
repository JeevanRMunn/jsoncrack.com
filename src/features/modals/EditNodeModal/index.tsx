import React, { useCallback, useMemo } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  TextInput,
  Textarea,
  Flex,
  CloseButton,
  Button,
  Group,
  ScrollArea,
  Divider,
} from "@mantine/core";
import useNodeEdit from "../../../store/useNodeEdit";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import updateJsonAtPath, { parseEditedValue } from "../../editor/views/GraphView/lib/updateJsonAtPath";
import toast from "react-hot-toast";

// Helper to get JSON path string representation
const jsonPathToString = (path?: Array<string | number>) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const editingNode = useNodeEdit(state => state.editingNode);
  const editedItems = useNodeEdit(state => state.editedItems);
  const updateEditedValue = useNodeEdit(state => state.updateEditedValue);
  const resetEditedValues = useNodeEdit(state => state.resetEditedValues);
  const clearEdit = useNodeEdit(state => state.clearEdit);

  // group editedItems by their group property (undefined grouped as top-level)
  const grouped = useMemo(() => {
    const groups: Record<string, typeof editedItems> = {};
    editedItems.forEach(item => {
      const g = item.group ?? "__root__";
      if (!groups[g]) groups[g] = [];
      groups[g].push(item);
    });
    return groups;
  }, [editedItems]);

  const handleSave = useCallback(() => {
    try {
      if (!editingNode) return;

      let updatedJson = useJson.getState().json;

      // Apply all edits to the JSON
      for (const item of editedItems) {
        if (item.value === item.original) continue; // skip unchanged

        const parsed = parseEditedValue(item.value, item.type as any);
        try {
          updatedJson = updateJsonAtPath(updatedJson, item.path, parsed);
        } catch (err) {
          console.warn(`Failed to update path ${item.path}`, err);
          throw new Error(`Failed to update ${item.label || "value"}: ${(err as Error).message}`);
        }
      }

      // Update stores with the final JSON
      useFile.getState().setContents({ contents: updatedJson, hasChanges: true, skipUpdate: true });
      useJson.getState().setJson(updatedJson);

      const changedCount = editedItems.filter(item => item.value !== item.original).length;

      if (changedCount > 0) {
        toast.success(`Updated ${changedCount} ${changedCount === 1 ? "property" : "properties"}`);
      } else {
        toast("No changes made");
      }

      clearEdit();
      onClose?.();
    } catch (err: any) {
      console.warn("Failed to save edits", err);
      toast.error(`Failed to save: ${err?.message || "Unknown error"}`);
    }
  }, [editingNode, editedItems, clearEdit, onClose]);

  const handleCancel = useCallback(() => {
    resetEditedValues && resetEditedValues();
    clearEdit();
    onClose?.();
  }, [resetEditedValues, clearEdit, onClose]);
  const hasChanges = useMemo(() => editedItems.some(item => item.value !== item.original), [editedItems]);

  if (!editingNode || editedItems.length === 0) return null;

  return (
    <Modal size="lg" opened={opened} onClose={handleCancel} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <Text fz="sm" fw={600}>
            Content
          </Text>
          <CloseButton onClick={handleCancel} />
        </Flex>

        {/* Editable Fields */}
        <ScrollArea.Autosize mah={400} type="auto">
          <Stack gap="md" pr="md">
            {/* Render root group first */}
            {grouped["__root__"]?.map(item => {
              const isLong = item.value.length > 50 || item.value.includes("\n");
              return (
                <div key={item.id}>
                  <Text fz="xs" fw={500} mb={6}>
                    {item.label}
                  </Text>
                  {isLong ? (
                    <Textarea
                      value={item.value}
                      onChange={e => updateEditedValue(item.id, e.currentTarget.value)}
                      placeholder="Enter value"
                      minRows={3}
                      maxRows={6}
                      styles={{ input: { fontFamily: "monospace", fontSize: "12px" } }}
                    />
                  ) : (
                    <TextInput
                      value={item.value}
                      onChange={e => updateEditedValue(item.id, e.currentTarget.value)}
                      placeholder="Enter value"
                      styles={{ input: { fontFamily: "monospace", fontSize: "12px" } }}
                    />
                  )}
                </div>
              );
            })}

            {/* Render other groups */}
            {Object.keys(grouped)
              .filter(g => g !== "__root__")
              .map(groupKey => (
                <div key={groupKey}>
                  <Text fz="sm" fw={600} mb={6}>
                    {groupKey}
                  </Text>
                  <Stack gap="sm">
                    {grouped[groupKey].map(item => {
                      const isLong = item.value.length > 50 || item.value.includes("\n");
                      return (
                        <div key={item.id}>
                          <Text fz="xs" fw={500} mb={6}>
                            {item.label}
                          </Text>
                          {isLong ? (
                            <Textarea
                              value={item.value}
                              onChange={e => updateEditedValue(item.id, e.currentTarget.value)}
                              placeholder="Enter value"
                              minRows={3}
                              maxRows={6}
                              styles={{ input: { fontFamily: "monospace", fontSize: "12px" } }}
                            />
                          ) : (
                            <TextInput
                              value={item.value}
                              onChange={e => updateEditedValue(item.id, e.currentTarget.value)}
                              placeholder="Enter value"
                              styles={{ input: { fontFamily: "monospace", fontSize: "12px" } }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </Stack>
                </div>
              ))}
          </Stack>
        </ScrollArea.Autosize>

        <Divider />

        {/* JSON Path (Read-only) */}
        <Stack gap="xs">
          <Text fz="xs" fw={500}>
            JSON Path
          </Text>
          <Text
            fz="xs"
            ff="monospace"
            p="xs"
            bg="rgba(0, 0, 0, 0.1)"
            style={{ wordBreak: "break-all", borderRadius: "4px" }}
          >
            {jsonPathToString(editingNode.path)}
          </Text>
        </Stack>

        {/* Action Buttons */}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handleSave} color="blue" disabled={!hasChanges}>
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
