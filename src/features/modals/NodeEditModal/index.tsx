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
  Alert,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { updateJsonByPath } from "../../../lib/utils/updateJsonByPath";
import useFile from "../../../store/useFile";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeEditModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [fields, setFields] = React.useState<
    Array<{
      key: string | null;
      label: string;
      path: any[] | undefined;
      type: string | undefined;
      value: string;
      originalValue: any;
      error?: string | null;
    }>
  >([]);
  const [isEditing, setIsEditing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  // Initialize fields when node changes
  React.useEffect(() => {
    if (nodeData && opened) {
      const nodeRows = nodeData.text ?? [];
      const newFields: any[] = [];

      // If single primitive node (no key) treat as single editable value
      if (nodeRows.length === 1 && !nodeRows[0].key) {
        newFields.push({
          key: null,
          label: "Value",
          path: nodeData.path,
          type: nodeRows[0].type,
          value: String(nodeRows[0].value ?? ""),
          originalValue: nodeRows[0].value,
          error: null,
        });
      } else {
        // For object-like nodes, build entries for primitive properties
        nodeRows.forEach(row => {
          if (row.key == null) return;
          const isPrimitive = row.type !== "object" && row.type !== "array";
          newFields.push({
            key: row.key,
            label: String(row.key),
            path: [...(nodeData.path ?? []), row.key],
            type: row.type,
            value: String(row.value ?? ""),
            originalValue: row.value,
            error: isPrimitive ? null : "non-editable",
          });
        });
      }

      setFields(newFields);
      setIsEditing(false);
      setError(null);
    }
  }, [nodeData, opened]);

  // Helper: parse user input respecting original type
  const parseValue = (input: string, originalType?: string) => {
    const s = input?.trim();
    if (originalType === "number") {
      const n = Number(s);
      if (Number.isNaN(n)) return { ok: false, error: "Invalid number" };
      return { ok: true, value: n };
    }
    if (originalType === "boolean") {
      if (/^true$/i.test(s)) return { ok: true, value: true };
      if (/^false$/i.test(s)) return { ok: true, value: false };
      return { ok: false, error: "Invalid boolean" };
    }
    if (originalType === "null") {
      if (s === "null" || s === "") return { ok: true, value: null };
      return { ok: false, error: "Value must be null" };
    }

    // If looks like an object or array or explicit JSON, try JSON.parse
    if (s?.startsWith("{") || s?.startsWith("[") || (s?.startsWith('"') && s?.endsWith('"'))) {
      try {
        return { ok: true, value: JSON.parse(s) };
      } catch (e) {
        return { ok: false, error: "Invalid JSON" };
      }
    }

    // Otherwise treat as string
    return { ok: true, value: input };
  };

  const handleSave = React.useCallback(async () => {
    if (!nodeData) {
      setError("Unable to determine node");
      return;
    }

    try {
      setError(null);
      let currentJson = JSON.parse(contents);

      // Validate and apply each changed field
      for (const f of fields) {
        // skip non-editable rows
        if (f.error === "non-editable") continue;

        const changed = String(f.value) !== String(f.originalValue ?? "");
        if (!changed) continue;

        const parsed = parseValue(f.value, f.type as string | undefined);
        if (!parsed.ok) {
          setError(parsed.error ?? "Invalid value");
          return;
        }

        const targetPath = f.path ?? nodeData.path;
        currentJson = updateJsonByPath(currentJson, targetPath ?? [], parsed.value);
      }

      const newContents = JSON.stringify(currentJson, null, 2);
      setContents({ contents: newContents, hasChanges: true });

      setIsEditing(false);
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to save changes";
      setError(errorMessage);
    }
  }, [nodeData, contents, fields, setContents, onClose]);

  const handleCancel = React.useCallback(() => {
    setIsEditing(false);
    setFields(prev => prev.map(f => ({ ...f, value: String(f.originalValue ?? "") })));
    setError(null);
    onClose();
  }, [onClose]);

  if (!nodeData) return null;

  return (
    <Modal size="auto" opened={opened} onClose={handleCancel} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="sm" fw={600}>
            {isEditing ? "Edit Node Value" : "Node Details"}
          </Text>
          <CloseButton onClick={handleCancel} />
        </Flex>

        {error && (
          <Alert color="red" title="Error">
            {error}
          </Alert>
        )}

        {!isEditing ? (
          <>
            <Stack gap="xs">
              <Text fz="xs" fw={500}>
                Current Values
              </Text>
              <ScrollArea.Autosize mah={200} maw={600}>
                <Stack gap="xs">
                  {fields.map(f => (
                    <Flex key={String(f.key)} align="center" justify="space-between">
                      <Text fz="sm" fw={500} style={{ minWidth: 120 }}>
                        {f.label}
                      </Text>
                      <Text c="dimmed">{String(f.originalValue)}</Text>
                    </Flex>
                  ))}
                </Stack>
              </ScrollArea.Autosize>
            </Stack>

            <Stack gap="xs">
              <Text fz="xs" fw={500}>
                JSON Path
              </Text>
              <ScrollArea.Autosize maw={600}>
                <CodeHighlight
                  code={jsonPathToString(nodeData.path)}
                  miw={350}
                  mah={150}
                  language="json"
                  copyLabel="Copy to clipboard"
                  copiedLabel="Copied to clipboard"
                  withCopyButton
                />
              </ScrollArea.Autosize>
            </Stack>

            <Button onClick={() => setIsEditing(true)} fullWidth mt="md">
              Edit Values
            </Button>
          </>
        ) : (
          <>
            <Stack gap="xs">
              <Text fz="xs" fw={500}>
                Edit Fields
              </Text>
              <ScrollArea.Autosize mah={300} maw={600}>
                <Stack gap="sm">
                  {fields.map((f, idx) => (
                    <div key={`${String(f.key)}-${idx}`}>
                      <Text fz="xs" fw={500}>
                        {f.label} {f.type ? `(${f.type})` : ""}
                      </Text>
                      {f.error === "non-editable" ? (
                        <Text c="dimmed">{String(f.originalValue)}</Text>
                      ) : (
                        <TextInput
                          value={f.value}
                          onChange={e => {
                            const next = [...fields];
                            next[idx] = { ...next[idx], value: e.currentTarget.value };
                            setFields(next);
                          }}
                          placeholder="Enter value"
                        />
                      )}
                      {f.error && f.error !== "non-editable" && (
                        <Text c="red" fz="xs">
                          {f.error}
                        </Text>
                      )}
                    </div>
                  ))}
                </Stack>
              </ScrollArea.Autosize>
            </Stack>

            <Group justify="flex-end" gap="xs">
              <Button
                variant="default"
                onClick={() => {
                  setIsEditing(false);
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSave} color="green">
                Save
              </Button>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
};
