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
  Textarea,
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import toast from "react-hot-toast";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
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

function getValueAtPath(obj: any, path?: NodeData["path"]) {
  if (!path || path.length === 0) return obj;
  let cur = obj;
  for (const seg of path) {
    if (cur == null) return undefined;
    cur = cur[seg as any];
  }
  return cur;
}

function setValueAtPath(obj: any, path: NodeData["path"] | undefined, value: any) {
  if (!path || path.length === 0) return value;
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i];
    if (cur[seg as any] == null) cur[seg as any] = typeof path[i + 1] === "number" ? [] : {};
    cur = cur[seg as any];
  }
  cur[path[path.length - 1] as any] = value;
  return obj;
}

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const getContents = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);
  const setGraph = useGraph.getState().setGraph;
  const setJsonStore = useJson.getState?.().setJson;

  const [isEditing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => {
    setEditing(false);
    // initialize draft from node contents (friendly JSON)
    setDraft(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData]);

  const handleStartEdit = () => {
    // if node has an object/array path, try populate the draft with the actual value from full JSON
    const full = getContents();
    if (full) {
      try {
        const parsed = JSON.parse(full);
        const nodeValue = getValueAtPath(parsed, nodeData?.path);
        if (nodeValue !== undefined) {
          setDraft(JSON.stringify(nodeValue, null, 2));
        }
      } catch {
        // fallback to normalized node data
        setDraft(normalizeNodeData(nodeData?.text ?? []));
      }
    } else {
      setDraft(normalizeNodeData(nodeData?.text ?? []));
    }
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setDraft(normalizeNodeData(nodeData?.text ?? []));
  };

  const handleSave = () => {
    try {
      const fullContents = getContents() ?? "{}";
      const parsedFull = JSON.parse(fullContents);
      let parsedDraft;
      try {
        parsedDraft = JSON.parse(draft);
      } catch {
        // if user entered a primitive without quotes, treat as string
        parsedDraft = draft;
      }

      const newFull = setValueAtPath(parsedFull, nodeData?.path, parsedDraft);
      const newContents = JSON.stringify(newFull, null, 2);
      setContents({ contents: newContents, hasChanges: false });

      // try to update graph and tree stores if available
      try {
        setGraph?.(newContents);
      } catch {}
      try {
        if (typeof setJsonStore === "function") setJsonStore(newContents);
      } catch {}

      toast.success("Saved node changes");
      setEditing(false);
      onClose?.();
    } catch (err) {
      toast.error("Unable to save. Ensure JSON is valid.");
      console.error(err);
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
              {!isEditing ? (
                <Button size="xs" variant="outline" onClick={handleStartEdit}>
                  Edit
                </Button>
              ) : (
                <Group>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                </Group>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {!isEditing ? (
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
            <Textarea
              value={draft}
              onChange={e => setDraft(e.currentTarget.value)}
              minRows={8}
              autosize
              placeholder="Edit node value (JSON)"
              styles={{ input: { fontFamily: "monospace", fontSize: 13 } }}
            />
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
      </Stack>
    </Modal>
  );
};
