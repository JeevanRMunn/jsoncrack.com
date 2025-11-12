import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import Editor from "@monaco-editor/react";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

const getAtPath = (root: any, path: Array<string | number>) => {
  let cur = root;
  for (const key of path ?? []) cur = cur?.[key as any];
  return cur;
};

const setAtPath = (root: any, path: Array<string | number>, value: any) => {
  if (!path || path.length === 0) return value;
  const last = path[path.length - 1];
  let cur = root;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (typeof key === "number") {
      if (!Array.isArray(cur[key])) cur[key] = [];
    } else {
      if (typeof cur[key] !== "object" || cur[key] === null) cur[key] = {};
    }
    cur = cur[key];
  }
  cur[last as any] = value;
  return root;
};

const jsonString = (v: unknown) => JSON.stringify(v, null, 2);

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  const refreshDraftFromSource = React.useCallback(() => {
    const root = JSON.parse(getJson());
    const current = getAtPath(root, nodeData?.path ?? []);
    setDraft(jsonString(current));
  }, [getJson, nodeData?.path]);

  React.useEffect(() => {
    if (opened && nodeData) {
      setEditing(false);
      refreshDraftFromSource();
    }
  }, [opened, nodeData, refreshDraftFromSource]);

  const onEdit = () => setEditing(true);

  const onCancel = () => {
    setEditing(false);
    refreshDraftFromSource();
  };

  const onSave = async () => {
    if (!nodeData) return;
    try {
      const parsed = JSON.parse(draft.trim());
      const root = JSON.parse(getJson());
      const current = getAtPath(root, nodeData.path ?? []);
      const nextValue =
        parsed &&
        current &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        typeof current === "object" &&
        !Array.isArray(current)
          ? { ...(current as Record<string, unknown>), ...(parsed as Record<string, unknown>) }
          : parsed;
      const updated = setAtPath(structuredClone(root), nodeData.path ?? [], nextValue);
      await setContents({ contents: jsonString(updated) });
      setEditing(false);
      refreshDraftFromSource();
    } catch {
      return;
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
              {!editing && (
                <Button size="xs" onClick={onEdit}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" onClick={onSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={onCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={300} maw={700}>
            {!editing ? (
              <CodeHighlight code={draft} miw={350} maw={700} language="json" withCopyButton />
            ) : (
              <Editor
                height="300px"
                defaultLanguage="json"
                value={draft}
                onChange={v => setDraft(v ?? "")}
                theme="vs-dark"
                options={{
                  minimap: { enabled: false },
                  wordWrap: "on",
                  fontSize: 14,
                  scrollBeyondLastLine: false,
                }}
              />
            )}
          </ScrollArea.Autosize>
        </Stack>
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={700}>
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
