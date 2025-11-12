import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { modify, applyEdits, parseTree, findNodeAtLocation, getNodeValue } from "jsonc-parser";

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

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");

  const [formValues, setFormValues] = React.useState<Record<number, string>>({});

  const resetFormValuesFromNode = (nodeVal?: any) => {
    const next: Record<number, string> = {};
    if (!nodeData) return next;
    nodeData.text?.forEach((row, i) => {
      if (row.type !== "object" && row.type !== "array") {
        if (typeof row.value === "string") next[i] = `${row.value}`;
        else if (row.value === null) next[i] = "null";
        else next[i] = `${row.value}`;
      }
    });
    return next;
  };

  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);

  React.useEffect(() => {
    if (!nodeData) return;
    setIsEditing(false);

    try {
      const original = getJson();
      const tree = parseTree(original);
      if (tree && nodeData.path && nodeData.path.length >= 0) {
        const found = findNodeAtLocation(tree, nodeData.path as any);
        if (found) {
          const value = getNodeValue(found as any);
          if (typeof value !== "undefined") {
            setEditValue(JSON.stringify(value, null, 2));
            setFormValues(resetFormValuesFromNode(value));
            return;
          }
        }
      }
    } catch (e) {
      return;
    }

    setEditValue(normalizeNodeData(nodeData.text ?? []));
    setFormValues(resetFormValuesFromNode());
  }, [nodeData, getJson]);

  const handleStartEdit = () => {
    setIsEditing(true);
    setFormValues(resetFormValuesFromNode());
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setFormValues(resetFormValuesFromNode());
  };

  const handleSave = () => {
    if (!nodeData) return;
    try {
      const original = getJson();

      const tree = parseTree(original);
      let subtree: any = undefined;
      if (tree && nodeData.path && nodeData.path.length >= 0) {
        const found = findNodeAtLocation(tree, nodeData.path as any);
        if (found) subtree = getNodeValue(found as any);
      }

      if (typeof subtree === "undefined") {
        try {
          subtree = JSON.parse(normalizeNodeData(nodeData.text ?? []));
        } catch (e) {
          subtree = normalizeNodeData(nodeData.text ?? []);
        }
      }

      const isPrimitiveNode = nodeData.text && nodeData.text.length === 1 && nodeData.text[0].key === null;

      let newValue: any = subtree;

      if (isPrimitiveNode) {
        const raw = formValues[0] ?? "";
        try {
          newValue = JSON.parse(raw);
        } catch (e) {
          newValue = raw;
        }
      } else {
        if (Array.isArray(subtree)) newValue = [...subtree];
        else if (subtree && typeof subtree === "object") newValue = { ...subtree };
        else newValue = {};

        nodeData.text?.forEach((row, i) => {
          if (row.type !== "object" && row.type !== "array") {
            const key = row.key ?? String(i);
            const raw = formValues[i];
            if (typeof raw === "undefined") return;
            try {
              (newValue as any)[key] = JSON.parse(raw);
            } catch (e) {
              (newValue as any)[key] = raw;
            }
          }
        });
      }

      if (nodeData.path && nodeData.path.length >= 0) {
        const edits = modify(original, nodeData.path as any, newValue, {
          formattingOptions: { insertSpaces: true, tabSize: 2 },
        });
        const newJson = applyEdits(original, edits);
        setContents({ contents: newJson, hasChanges: true });
      } else {
        const newJson = JSON.stringify(newValue, null, 2);
        setContents({ contents: newJson, hasChanges: true });
      }

      setIsEditing(false);
      onClose?.();
    } catch (error) {
      console.error("Failed to save node edit", error);
    }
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
              {!isEditing ? (
                <Button size="xs" color="blue" onClick={handleStartEdit}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="red" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Stack gap="xs">
                {nodeData?.text?.map((row, i) => {
                  if (row.type === "array" || row.type === "object") {
                    return null;
                  }

                  const label = row.key ?? "value";
                  const value = formValues[i] ?? "";

                  if (label.toLowerCase() === "color" && typeof row.value === "string" && /^#?[0-9A-Fa-f]{3,8}$/.test(String(row.value))) {
                    return (
                      <TextInput
                        key={i}
                        label={label}
                        value={value}
                        onChange={e => setFormValues(s => ({ ...s, [i]: e.currentTarget.value }))}
                      />
                    );
                  }

                  return (
                    <TextInput
                      key={i}
                      label={label}
                      value={value}
                      onChange={e => setFormValues(s => ({ ...s, [i]: e.currentTarget.value }))}
                    />
                  );
                })}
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