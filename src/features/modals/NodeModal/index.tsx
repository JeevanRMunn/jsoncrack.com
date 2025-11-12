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
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);

  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState<string>("{}");

  React.useEffect(() => {
    setEditing(false);
    setDraft(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData, opened]);

  const handleEdit = () => {
    setEditing(true);
  };

  const setValueAtPath = (obj: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) {
      // replace root
      return value;
    }

    const clone = Array.isArray(obj) ? obj.slice() : { ...obj };
    let cur: any = clone;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof seg === "number") {
        if (!Array.isArray(cur)) cur = [];
        if (!cur[seg]) cur[seg] = {};
        cur = cur[seg];
      } else {
        if (cur[seg] === undefined) cur[seg] = {};
        cur = cur[seg];
      }
    }

    const last = path[path.length - 1] as any;
    if (typeof last === "number") {
      if (!Array.isArray(cur)) cur = [];
      cur[last] = value;
    } else {
      cur[last] = value;
    }

    return clone;
  };

  const handleSave = () => {
    if (!nodeData) return;

    let parsed: any;
    try {
      parsed = JSON.parse(draft);
    } catch (e) {
      // try to treat as primitive string
      try {
        // for unquoted strings, treat them as string value
        parsed = draft;
      } catch (err) {
        window.alert("Invalid JSON. Please fix the content before saving.");
        return;
      }
    }

    try {
      const current = JSON.parse(getJson());
      const updated = setValueAtPath(current, nodeData.path, parsed);
      setJson(JSON.stringify(updated, null, 2));
      setEditing(false);
    } catch (err) {
      window.alert("Failed to update JSON: " + (err as any).message);
    }
  };

  const handleCancel = () => {
    setDraft(normalizeNodeData(nodeData?.text ?? []));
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
            <Flex gap="xs" align="center">
              {!editing && (
                <Button size="xs" variant="light" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              {editing && (
                <Group>
                  <Button size="xs" onClick={handleSave} color="green">
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </Group>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!editing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                minRows={6}
                maxRows={20}
                value={draft}
                onChange={e => setDraft(e.currentTarget.value)}
                autosize
              />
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
