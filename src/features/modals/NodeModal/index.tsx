import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import { toast } from "react-hot-toast";
import useFile from "../../../store/useFile";
import useConfig from "../../../store/useConfig";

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
  const setContents = useFile(state => state.setContents);
  const liveTransformEnabled = useConfig(state => state.liveTransformEnabled);

  const [editMode, setEditMode] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState<string>("{}");

  const originalContent = React.useMemo(() => normalizeNodeData(nodeData?.text ?? []), [nodeData?.text]);

  // initialize editedContent when modal opens or selected node changes
  React.useEffect(() => {
    setEditedContent(originalContent);
    setEditMode(false);
  }, [originalContent, opened]);

  const isChanged = React.useMemo(() => editedContent.trim() !== originalContent.trim(), [editedContent, originalContent]);

  // helper: set value at path on a root object
  const setValueAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) return value; // replace root

    let cur: any = root;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i];
      if (typeof seg === "number") {
        if (!Array.isArray(cur[seg])) cur[seg] = [];
        cur = cur[seg];
      } else {
        if (cur[seg] === undefined) cur[seg] = {};
        cur = cur[seg];
      }
    }

    const last = path[path.length - 1];
    if (typeof last === "number") {
      if (!Array.isArray(cur)) cur = [];
      cur[last] = value;
    } else {
      cur[last] = value;
    }

    return root;
  };

  const onSave = () => {
    try {
      const rawRoot = JSON.parse(useJson.getState().getJson());
      let parsed: any;
      const trimmed = editedContent.trim();
      try {
        parsed = JSON.parse(trimmed);
      } catch (err) {
        // fallback: treat as string/primitive
        if (/^\d+$/.test(trimmed)) parsed = Number(trimmed);
        else if (trimmed === "true" || trimmed === "false") parsed = trimmed === "true";
        else parsed = trimmed;
      }

  const updated = setValueAtPath(rawRoot, nodeData?.path, parsed);
  const jsonStr = JSON.stringify(updated, null, 2);
  // persist via useJson so graph will re-parse
  setJson(jsonStr);
  // also update the left-side editor contents so the JSON view stays in sync
  // if live transform is enabled, setContents will trigger a debounced update to useJson;
  // we still call setJson explicitly above to ensure immediate graph update.
  setContents({ contents: jsonStr, hasChanges: false, skipUpdate: true });
      setEditMode(false);
      toast.success("Saved successfully");
    } catch (err) {
      // simple error handling; keep modal open for user to fix
      // eslint-disable-next-line no-console
      console.error("Failed to save node content", err);
      toast.error("Failed to save content: invalid JSON or update error");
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
            <Flex gap="xs" align="center">
              {editMode ? (
                <>
                  <Button size="xs" color="green" onClick={onSave} disabled={!isChanged}>
                    Save
                  </Button>
                  <Button size="xs" variant="subtle" onClick={() => { setEditMode(false); setEditedContent(originalContent); }}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={() => setEditMode(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {editMode ? (
              <Textarea
                minRows={6}
                value={editedContent}
                onChange={e => setEditedContent(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
              />
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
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
