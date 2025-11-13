import React from "react";
import type { ModalProps } from "@mantine/core";
import {Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group, Divider, Paper,} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
import { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

/* Get the JSON value at a path */
const getNodeValueFromPath = (root: any, path: (string | number)[]) => {
  let current = root;
  for (const seg of path) current = current[seg];
  return current;
};

/* Build preview JSON using only primitive fields */
const buildPreviewObject = (rows: NodeData["text"]) => {
  if (!rows || rows.length === 0) return "{}";

  if (rows.length === 1 && !rows[0].key) {
    const v = rows[0].value;
    return typeof v === "string" ? v : String(v);
  }

  const obj: Record<string, any> = {};
  rows.forEach((r) => {
    if (r.key && r.type !== "object" && r.type !== "array") obj[r.key] = r.value;
  });

  return JSON.stringify(obj, null, 2);
};

/* Convert node path into JSONPath text */
const stringifyJsonPath = (path?: (string | number)[]) => {
  if (!path || path.length === 0) return "$";
  const parts = path.map((p) => (typeof p === "number" ? p : `"${p}"`));
  return `$[${parts.join("][")}]`;
};

/* Replace a value inside JSON at a path */
const overwriteJsonAtPath = (
  root: any,
  path: (string | number)[],
  newVal: any
) => {
  const clone = JSON.parse(JSON.stringify(root));
  let cursor = clone;

  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (cursor[key] === undefined) {
      cursor[key] = typeof path[i + 1] === "number" ? [] : {};
    }
    cursor = cursor[key];
  }

  cursor[path[path.length - 1]] = newVal;
  return clone;
};

/* Parse user-entered text into JSON or primitive */
const parseEditedContent = (text: string) => {
  const t = text.trim();

  try {
    return JSON.parse(t);
  } catch {}

  if (t === "true" || t === "false") return t === "true";
  if (t === "null") return null;
  if (!isNaN(Number(t)) && t !== "") return Number(t);

  return t.replace(/^"(.*)"$/, "$1");
};

/* Main modal component */
export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const node = useGraph((s) => s.selectedNode);
  const loadJson = useJson((s) => s.getJson);
  const saveJsonFile = useFile((s) => s.setContents);

  const [editing, setEditing] = React.useState(false);
  const [editorText, setEditorText] = React.useState("");

  /* Load full JSON value when editing */
  React.useEffect(() => {
    if (editing && node) {
      const parsed = JSON.parse(loadJson());
      const currentValue = node.path && node.path.length > 0? getNodeValueFromPath(parsed, node.path): parsed;
      setEditorText(JSON.stringify(currentValue, null, 2));
    }
  }, [editing, node, loadJson]);

  /* Save edited JSON value */
  const handleSave = () => {
    try {
      const newValue = parseEditedContent(editorText);
      const originalJson = JSON.parse(loadJson());

      const updatedJson = !node?.path || node.path.length === 0 ? newValue: overwriteJsonAtPath(originalJson, node.path, newValue);

      saveJsonFile({
        contents: JSON.stringify(updatedJson, null, 2),
      });

      toast.success("Value updated");
      setEditing(false);
      onClose();
    } catch {
      toast.error("Invalid JSON entered");
    }
  };

  return (
    <Modal
      size="auto"
      opened={opened}
      onClose={onClose}
      centered
      withCloseButton={false}
    >
      <Stack gap="md">
        {/* Header */}
        <Flex justify="space-between" align="center">
          <Text size="xs" fw={600}>Node Data</Text>

          <Flex gap="xs" align="center">
            {!editing && (
              <Button size="xs" variant="light" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
            <CloseButton onClick={onClose} />
          </Flex>
        </Flex>

        {/* Editable view */}
        {editing ? (
          <Paper p="sm" radius="md" withBorder shadow="xs">
            <Text size="xs" fw={500} mb={6} c="dimmed">Edit JSON value</Text>

            <Textarea
              value={editorText}
              onChange={(e) => setEditorText(e.currentTarget.value)}
              minRows={8}
              maxRows={16}
              autosize
              styles={{
                input: {
                  fontFamily: `'Fira Code', monospace`,
                  fontSize: "12px",
                },
              }}
            />

            <Group justify="flex-end" mt="sm">
              <Button
                size="xs"
                variant="subtle"
                onClick={() => {
                  setEditing(false);
                  setEditorText("");
                }}
              >
                Cancel
              </Button>
              <Button size="xs" color="teal" onClick={handleSave}>
                Save
              </Button>
            </Group>
          </Paper>
        ) : (
          /* Read-only preview */
          <ScrollArea.Autosize mah={250} maw={600}>
            <CodeHighlight
              code={buildPreviewObject(node?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
          </ScrollArea.Autosize>
        )}

        <Divider my="xs" />

        {/* JSON path display */}
        <Text size="xs" fw={600}>JSON Path</Text>
        <ScrollArea.Autosize maw={600}>
          <CodeHighlight
            code={stringifyJsonPath(node?.path)}
            miw={250}
            mah={200}
            language="json"
            withCopyButton
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
