import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import { toast } from "react-hot-toast";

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
  const getContents = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");

  React.useEffect(() => {
    setEditing(false);
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData]);

  // Helper to set value at json path
  const setValueAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) {
      // replace whole root
      return value;
    }

    const clone = Array.isArray(root) ? [...root] : { ...root };
    let cur: any = clone;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as any;
      if (typeof seg === "number") {
        cur[seg] = Array.isArray(cur[seg]) ? [...cur[seg]] : { ...cur[seg] };
        cur = cur[seg];
      } else {
        cur[seg] = cur[seg] !== undefined ? (Array.isArray(cur[seg]) ? [...cur[seg]] : { ...cur[seg] }) : {};
        cur = cur[seg];
      }
    }

    const last = path[path.length - 1] as any;
    cur[last] = value;
    return clone;
  };

  const handleSave = async () => {
    if (!nodeData) return;
    try {
      // Try to parse as JSON; if it fails, try to coerce primitive values
      let parsed: any;
      try {
        parsed = JSON.parse(editValue);
      } catch (e) {
        const t = editValue.trim();
        if (t === "true") parsed = true;
        else if (t === "false") parsed = false;
        else if (t === "null") parsed = null;
        else if (!Number.isNaN(Number(t)) && t !== "") parsed = Number(t);
        else parsed = t; // treat as string
      }

      const contents = getContents();
      const json = JSON.parse(contents);

      const newJson = setValueAtPath(json, nodeData.path, parsed);

      const newContents = JSON.stringify(newJson, null, 2);

      // update the editor contents which also updates graph via existing flows
      setContents({ contents: newContents, hasChanges: true });

      toast.success("Saved node");
      setEditing(false);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Invalid JSON");
    }
  };

  const handleCancel = () => {
    setEditing(false);
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {!editing && (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </div>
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
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                style={{ fontFamily: "monospace" }}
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
