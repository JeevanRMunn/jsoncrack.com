import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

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

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    // reset editing state when modal opens/closes or node changes
    setEditing(false);
    setSaving(false);
    setValue(normalizeNodeData(nodeData?.text ?? []));
  }, [opened, nodeData]);

  const parseEditedValue = (raw: string) => {
    // try to parse JSON first, otherwise return as string/primitive
    try {
      return JSON.parse(raw);
    } catch (e) {
      // fallback: try to coerce numbers/booleans, otherwise string
      if (/^\d+$/.test(raw)) return Number(raw);
      if (/^(true|false)$/.test(raw)) return raw === "true";
      return raw;
    }
  };

  const applyAtPath = (root: any, path: NodeData['path'] | undefined, newValue: any) => {
    if (!path || path.length === 0) return newValue;

    // clone root shallowly (deep clone isn't strictly necessary for small trees but keep simple)
    const cloned = Array.isArray(root) ? root.slice() : { ...(root ?? {}) };
    let cursor: any = cloned;

    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i] as string | number;
      if (cursor[seg] === undefined) {
        // create object or array based on next segment
        const nextSeg = path[i + 1];
        cursor[seg] = typeof nextSeg === 'number' ? [] : {};
      }
      cursor = cursor[seg];
    }

    const last = path[path.length - 1] as string | number;
    cursor[last] = newValue;
    return cloned;
  };

  const handleSave = async () => {
    if (!nodeData) return;
    setSaving(true);

    try {
      const edited = parseEditedValue(value);
      // get root JSON
      const rootStr = useJson.getState().getJson();
      let rootJson: any;
      try {
        rootJson = JSON.parse(rootStr);
      } catch (e) {
        // if root isn't valid JSON, abort
        throw new Error("Root JSON is invalid");
      }

      const updated = applyAtPath(rootJson, nodeData.path, edited);
      const updatedJsonString = JSON.stringify(updated, null, 2);
      
      // Update both useJson and useFile to sync the left-side editor
      setJson(updatedJsonString);
      useFile.getState().setContents({ contents: updatedJsonString, hasChanges: true });
      
      setEditing(false);
      onClose?.();
    } catch (e) {
      // ignore for now - ideally show validation error
      // console.error(e);
    } finally {
      setSaving(false);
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
            <Group gap={8} align="center">
              {!editing ? (
                <Button size="xs" color="#2e445aff" onClick={() => setEditing(true)} styles={{ label: { color: "#9bc3ffff" } }}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="green" onClick={handleSave} loading={saving}>
                    Save
                  </Button>
                  <Button size="xs" color="#3f3f3fff" onClick={() => { setEditing(false); setValue(normalizeNodeData(nodeData?.text ?? [])); }}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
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
                autosize
                minRows={4}
                maxRows={20}
                value={value}
                onChange={e => setValue(e.currentTarget.value)}
                placeholder="Edit node content"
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
