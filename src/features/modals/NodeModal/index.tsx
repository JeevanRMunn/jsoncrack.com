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
  NumberInput,
  Checkbox,
  Group,
  Box,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { modify, applyEdits } from "jsonc-parser";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

/**
 * return object from json removing array and object fields
 */
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || rowRowsLength(nodeRows) === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

function rowRowsLength(rows?: NodeData["text"]) {
  return rows ? rows.length : 0;
}

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

type EditableField = {
  id: number;
  key: string | null;
  type: string;
  // store current input values in typed form
  stringValue: string;
  numberValue?: number | null;
  booleanValue?: boolean;
  // full path to the field within JSON (array of segments)
  path: Array<string | number>;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [fields, setFields] = React.useState<EditableField[]>([]);

  // Build editable fields when opening modal or when selected node changes
  React.useEffect(() => {
    setIsEditing(false);
    if (!nodeData) {
      setFields([]);
      return;
    }

    const basePath = nodeData.path ?? [];
    const newFields: EditableField[] = [];

    // If single value node (no key), allow editing that single value
    if (nodeData.text.length === 1 && !nodeData.text[0].key) {
      const row = nodeData.text[0];
      const id = 0;
      const type = row.type;
      const stringValue = row.value == null ? "" : String(row.value);
      const numberValue = type === "number" ? Number(row.value) : undefined;
      const booleanValue = type === "boolean" ? Boolean(row.value) : undefined;
      newFields.push({
        id,
        key: null,
        type,
        stringValue,
        numberValue,
        booleanValue,
        path: basePath,
      });
    } else {
      // multiple rows: include only primitive rows (non-array/object)
      nodeData.text.forEach((row, idx) => {
        if (row.type === "array" || row.type === "object") return;
        const id = idx;
        const type = row.type;
        const stringValue = row.value == null ? "" : String(row.value);
        const numberValue = type === "number" ? Number(row.value) : undefined;
        const booleanValue = type === "boolean" ? Boolean(row.value) : undefined;
        // for keyed rows we append the key to the node path
        const path = [...basePath, ...(row.key ? [row.key] : [])];
        newFields.push({
          id,
          key: row.key,
          type,
          stringValue,
          numberValue,
          booleanValue,
          path,
        });
      });
    }

    setFields(newFields);
  }, [nodeData, opened]);

  React.useEffect(() => {
    // when modal closes, drop edit state
    if (!opened) {
      setIsEditing(false);
    }
  }, [opened]);

  const handleStartEdit = () => setIsEditing(true);

  const handleCancel = () => {
    // revert local edits
    if (nodeData) {
      // rebuild fields from nodeData
      const basePath = nodeData.path ?? [];
      const newFields: EditableField[] = [];
      if (nodeData.text.length === 1 && !nodeData.text[0].key) {
        const row = nodeData.text[0];
        newFields.push({
          id: 0,
          key: null,
          type: row.type,
          stringValue: row.value == null ? "" : String(row.value),
          numberValue: row.type === "number" ? Number(row.value) : undefined,
          booleanValue: row.type === "boolean" ? Boolean(row.value) : undefined,
          path: basePath,
        });
      } else {
        nodeData.text.forEach((row, idx) => {
          if (row.type === "array" || row.type === "object") return;
          newFields.push({
            id: idx,
            key: row.key,
            type: row.type,
            stringValue: row.value == null ? "" : String(row.value),
            numberValue: row.type === "number" ? Number(row.value) : undefined,
            booleanValue: row.type === "boolean" ? Boolean(row.value) : undefined,
            path: [...basePath, ...(row.key ? [row.key] : [])],
          });
        });
      }
      setFields(newFields);
    } else {
      setFields([]);
    }
    // Exit edit mode but keep modal open
    setIsEditing(false);
  };

  // update a field's value in state
  const updateField = (id: number, patch: Partial<EditableField>) => {
    setFields(prev => prev.map(f => (f.id === id ? { ...f, ...patch } : f)));
  };

  // convert input to JS value depending on original type
  const convertFieldValue = (f: EditableField): any => {
    if (f.type === "number") {
      // use numberValue if set, else try parse
      if (typeof f.numberValue === "number" && !Number.isNaN(f.numberValue)) return f.numberValue;
      const n = Number(f.stringValue);
      return Number.isNaN(n) ? f.stringValue : n;
    }
    if (f.type === "boolean") {
      return Boolean(f.booleanValue);
    }
    if (f.type === "null") {
      return null;
    }
    // default is string
    return f.stringValue;
  };

  const handleSave = async () => {
    if (!nodeData) return;
    let newJson = getJson();

    try {
      // For each field, call jsonc-parser.modify to generate edits and apply them
      for (const f of fields) {
        const value = convertFieldValue(f);
        // jsonc-parser expects path[] where string keys are property names and numbers are array indices
        const edits = modify(newJson, f.path as any, value, {
          formattingOptions: { insertSpaces: true, tabSize: 2 },
        });
        newJson = applyEdits(newJson, edits);
      }

      // Write new JSON to store (this will trigger the graph to rebuild)
      setJson(newJson);

      // Also update the editor's contents so the left editor reflects the change.
      // Use skipUpdate:true to avoid triggering a second graph rebuild from setContents' debouncedUpdateJson.
      useFile.getState().setContents({ contents: newJson, hasChanges: false, skipUpdate: true });

      // re-select the node in the new graph by matching path
      const nodes = useGraph.getState().nodes;
      const match = nodes.find(
        n => JSON.stringify(n.path ?? []) === JSON.stringify(nodeData.path ?? [])
      );
      if (match && setSelectedNode) {
        setSelectedNode(match);
      } else {
        // clear selection if not found
        setSelectedNode(null as any);
      }

      // Exit edit mode but keep the modal open (only Close button closes it)
      setIsEditing(false);
    } catch (err) {
      // For now, just console error; you can add toasts/notifications
      // eslint-disable-next-line no-console
      console.error("Failed to save node edits", err);
    }
  };

  if (!nodeData) {
    return (
      <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
        <Stack pb="sm" gap="sm">
          <Text>No node selected</Text>
        </Stack>
      </Modal>
    );
  }

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>

            <Group spacing="xs">
              {!isEditing ? (
                // Edit button (blue)
                <Button size="xs" color="blue" variant="filled" onClick={handleStartEdit}>
                  Edit
                </Button>
              ) : (
                // Save (green) and Cancel (red) while editing
                <>
                  <Button size="xs" color="teal" variant="filled" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="red" variant="filled" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              {/* Close button always available */}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              // read-only code view
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              // editing UI: inputs for each editable field
              <Box miw={350} maw={600}>
                <Stack spacing="sm">
                  {fields.length === 0 && (
                    <Text color="dimmed" fz="sm">
                      No editable values for this node.
                    </Text>
                  )}

                  {fields.map(f => (
                    <Box key={f.id}>
                      <Text fz="xs" fw={500} mb="xs">
                        {f.key ?? "(value)"}
                        <Text component="span" color="dimmed" fz="xs" ml="xs">
                          {f.type}
                        </Text>
                      </Text>

                      {f.type === "number" ? (
                        <NumberInput
                          value={f.numberValue ?? Number(f.stringValue ?? "")}
                          onChange={val =>
                            updateField(f.id, {
                              numberValue: val ?? null,
                              stringValue: String(val ?? ""),
                            })
                          }
                          precision={6}
                        />
                      ) : f.type === "boolean" ? (
                        <Checkbox
                          checked={Boolean(f.booleanValue)}
                          onChange={e =>
                            updateField(f.id, { booleanValue: e.currentTarget.checked })
                          }
                          label={f.stringValue}
                        />
                      ) : (
                        <TextInput
                          value={f.stringValue}
                          onChange={e => updateField(f.id, { stringValue: e.currentTarget.value })}
                        />
                      )}
                    </Box>
                  ))}
                </Stack>
              </Box>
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
