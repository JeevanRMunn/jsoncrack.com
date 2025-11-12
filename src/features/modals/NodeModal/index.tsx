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
  Group,
  Textarea,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

// Render only primitive rows into a JSON-ish string
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
  nodeRows?.forEach((row) => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

// Show JSONPath-like path: $["customer"][0]["name"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map((seg) => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Deep write: set value at path on a provided object and return it
const setValueAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
  if (!path || path.length === 0) {
    // Replace the root entirely
    return value;
  }

  let target: any = root;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (typeof key === "number") {
      target[key] = target[key] ?? [];
      target = target[key];
    } else {
      target[key] = target[key] ?? {};
      target = target[key];
    }
    if (target === undefined) return root; // bail if path broken
  }

  const last = path[path.length - 1];
  if (typeof last === "number") {
    if (!Array.isArray(target)) return root;
    target[last] = value;
  } else {
    target[last] = value;
  }
  return root;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph((state) => state.selectedNode);
  const getJson = useJson((state) => state.getJson);
  const setContents = useFile((state) => state.setContents);

  // Editing state
  const [editMode, setEditMode] = React.useState(false);
  const [edited, setEdited] = React.useState<string>("");

  React.useEffect(() => {
    setEdited(normalizeNodeData(nodeData?.text ?? []));
    setEditMode(false);
  }, [nodeData?.text]);

  const handleSave = async () => {
    if (!nodeData) return;
    try {
      // Try to parse as JSON; if it fails, keep as string
      let newValue: any;
      try {
        newValue = JSON.parse(edited);
      } catch {
        newValue = edited;
      }

      const rootStr = getJson();
      const rootObj = JSON.parse(rootStr);

      // Work on a deep copy
      const copy = JSON.parse(JSON.stringify(rootObj));
      const updated = setValueAtPath(copy, nodeData.path, newValue);
      const updatedStr = JSON.stringify(updated, null, 2);

      // Update left JSON editor and trigger graph refresh
      await setContents({ contents: updatedStr, hasChanges: true });

      setEditMode(false);
      handleClose(); // close after successful save
    } catch (e) {
      console.error("Save failed:", e);
    }
  };

  const handleCancel = () => {
    setEdited(normalizeNodeData(nodeData?.text ?? []));
    setEditMode(false);
  };

  // ✅ Reset edit state anytime the modal closes (Close button, backdrop, ESC)
  const handleClose = () => {
    setEditMode(false);
    setEdited(normalizeNodeData(nodeData?.text ?? []));
    onClose?.();
  };

  return (
    <Modal size="auto" opened={opened} onClose={handleClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>Content</Text>
            <Group spacing="xs">
              {!editMode ? (
                <Button
                  size="xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditMode(true);
                  }}
                >
                  Edit
                </Button>
              ) : (
                <>
                  <Button
                    size="xs"
                    color="green"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSave();
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCancel();
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={handleClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!editMode ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                value={edited}
                onChange={(ev) => setEdited(ev.currentTarget.value)}
                minRows={6}
                spellCheck={false}
                styles={{ input: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" } }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleSave();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    handleCancel();
                  }
                }}
              />
            )}
          </ScrollArea.Autosize>
        </Stack>

        <Text fz="xs" fw={500}>JSON Path</Text>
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
