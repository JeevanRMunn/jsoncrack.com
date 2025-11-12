import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";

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

// Get primitive values from nodeData for editing
const getPrimitiveFields = (nodeRows: NodeData["text"]) => {
  const fields: Record<string, string> = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object" && row.key) {
      fields[row.key] = String(row.value ?? "");
    }
  });
  return fields;
};

// Try to coerce a string input to a primitive: number, boolean, null or keep as string
const parsePrimitive = (value: string) => {
  if (value === "null") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (value !== "" && /^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  return value;
};

// Merge primitive fields into the existing target object/array at the provided path
const updateJsonWithNewValues = (
  jsonStr: string,
  path: (string | number)[] | undefined,
  newValues: Record<string, string>
): string => {
  try {
    const json = JSON.parse(jsonStr);
    // Clone to avoid mutating original
    const cloned = JSON.parse(JSON.stringify(json));

    // If no path provided, merge at root
    if (!path || path.length === 0) {
      Object.keys(newValues).forEach(k => {
        (cloned as any)[k] = parsePrimitive(newValues[k]);
      });
      return JSON.stringify(cloned, null, 2);
    }

    // Traverse to target
    let parent: any = null;
    let key: string | number | undefined;
    let cur: any = cloned;
    for (let i = 0; i < path.length; i++) {
      const seg = path[i];
      parent = cur;
      key = seg as any;
      cur = parent?.[seg as any];
      if (cur === undefined) {
        // If the path doesn't exist, create object
        parent[seg as any] = {};
        cur = parent[seg as any];
      }
    }

    // cur is the target node where we should merge primitive fields
    if (cur === null || typeof cur !== "object" || Array.isArray(cur)) {
      // If it's an array, try to set by numeric keys, otherwise merge into parent
      if (Array.isArray(cur)) {
        Object.entries(newValues).forEach(([k, v]) => {
          const idx = Number(k);
          if (!Number.isNaN(idx)) {
            cur[idx] = parsePrimitive(v);
          }
        });
      } else {
        // primitive value -> merge into parent object at key
        const newObj: any = {};
        Object.keys(newValues).forEach(k => {
          newObj[k] = parsePrimitive(newValues[k]);
        });
        if (parent && key !== undefined) {
          parent[key as any] = { ...(parent[key as any] || {}), ...newObj };
        }
      }
    } else {
      // normal object merge, preserve existing sibling keys
      Object.entries(newValues).forEach(([k, v]) => {
        cur[k] = parsePrimitive(v);
      });
    }

    return JSON.stringify(cloned, null, 2);
  } catch {
    return jsonStr;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Record<string, string>>({});

  // Reset edit state when selected node changes (or modal opened/closed)
  useEffect(() => {
    setIsEditing(false);
    setFormData({});
  }, [nodeData?.id, opened]);

  const handleEdit = () => {
    const fields = getPrimitiveFields(nodeData?.text ?? []);
    setFormData(fields);
    setIsEditing(true);
  };

  const handleSave = () => {
    const updatedContents = updateJsonWithNewValues(contents, nodeData?.path as any, formData);
    setContents({ contents: updatedContents });
    setIsEditing(false);
    setFormData({});
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({});
  };

  const handleFieldChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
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
              {!isEditing && (
                <Button variant="subtle" size="xs" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          {!isEditing ? (
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          ) : (
            <Stack gap="sm">
              {Object.entries(formData).map(([key, value]) => (
                <TextInput key={key} label={key} value={value} onChange={e => handleFieldChange(key, e.currentTarget.value)} />
              ))}
              <Flex gap="sm" justify="flex-end">
                <Button color="green" size="xs" onClick={handleSave}>
                  Save
                </Button>
                <Button color="red" size="xs" onClick={handleCancel}>
                  Cancel
                </Button>
              </Flex>
            </Stack>
          )}
        </Stack>

        {!isEditing && (
          <>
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
