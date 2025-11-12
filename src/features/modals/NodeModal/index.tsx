import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj = {} as Record<string, unknown>;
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

// helper: traverse object by path and return reference to target
const getTargetByPath = (root: any, path?: NodeData["path"]) => {
  if (!path || path.length === 0) return root;
  let cur = root;
  for (let i = 0; i < path.length; i++) {
    const seg = path[i] as string | number;
    if (cur == null) return undefined;
    cur = cur[seg as any];
  }
  return cur;
};

const parseInputValue = (value: string) => {
  if (value === "null") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  // number
  if (!Number.isNaN(Number(value)) && value.trim() !== "") return Number(value);
  return value;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const getContents = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  const [form, setForm] = React.useState<Record<string, string>>({});

  // initialize form whenever nodeData or opened changes
  React.useEffect(() => {
    if (!opened) {
      setEditing(false);
      setForm({});
      return;
    }

    const fields: Record<string, string> = {};
    nodeData?.text?.forEach(row => {
      if (row.type !== "array" && row.type !== "object" && row.key) {
        fields[row.key] = row.value == null ? "" : String(row.value);
      }
    });
    setForm(fields);
  }, [nodeData, opened]);

  const handleChange = (key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      const jsonStr = useJson.getState().getJson() || getContents();
      const root = JSON.parse(jsonStr);
      const target = getTargetByPath(root, nodeData?.path);
      if (target == null) throw new Error("Target node not found");

      Object.entries(form).forEach(([k, v]) => {
        target[k] = parseInputValue(v);
      });

      const newStr = JSON.stringify(root, null, 2);
      // update file contents which will update editor and graph
      await setContents({ contents: newStr });

      // Immediately update the shared JSON state so graph nodes are regenerated
      useJson.getState().setJson(newStr);

      // find the node in the refreshed graph by path and re-select it so the modal reloads
      const findByPath = (path?: NodeData["path"]) => {
        if (!path) return null;
        const nodes = useGraph.getState().nodes;
        return nodes.find(n => JSON.stringify(n.path) === JSON.stringify(path)) || null;
      };

      const refreshedNode = findByPath(nodeData?.path);
      if (refreshedNode) {
        useGraph.getState().setSelectedNode(refreshedNode);
      }

      setEditing(false);
    } catch (err) {
      console.error("Failed to save node edits:", err);
    }
  };

  const handleCancel = () => {
    // discard local edits and go back
    const fields: Record<string, string> = {};
    nodeData?.text?.forEach(row => {
      if (row.type !== "array" && row.type !== "object" && row.key) {
        fields[row.key] = row.value == null ? "" : String(row.value);
      }
    });
    setForm(fields);
    setEditing(false);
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
              {!editing && (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          {!editing ? (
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
            <ScrollArea.Autosize mah={250} maw={600}>
              <Stack gap="xs">
                {Object.keys(form).length === 0 && (
                  <Text fz="xs" color="dimmed">
                    No editable fields
                  </Text>
                )}
                {Object.entries(form).map(([key, value]) => (
                  <TextInput
                    key={key}
                    label={key}
                    value={value}
                    onChange={e => handleChange(key, e.currentTarget.value)}
                  />
                ))}
              </Stack>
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

        {editing && (
          <Group justify="right" gap="xs">
            <Button size="xs" variant="outline" color="red" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" onClick={handleSave}>
              Save
            </Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
