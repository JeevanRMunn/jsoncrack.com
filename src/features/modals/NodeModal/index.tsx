import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useFile from "../../../store/useFile";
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
  const setJson = useJson.getState().setJson;
  const getJson = useJson.getState().getJson;
  const setContents = useFile.getState().setContents;

  const [editing, setEditing] = React.useState(false);
  const [editableContent, setEditableContent] = React.useState("");
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (opened) {
      try {
        const fullJson = JSON.parse(getJson());
        const path = nodeData?.path ?? [];
        const valueAtPath =
          path && path.length > 0
            ? path.reduce((acc: any, key: any) => acc?.[key], fullJson)
            : fullJson;
        setEditableContent(
          typeof valueAtPath === "undefined"
            ? normalizeNodeData(nodeData?.text ?? [])
            : JSON.stringify(valueAtPath, null, 2)
        );
      } catch (e) {
        setEditableContent(normalizeNodeData(nodeData?.text ?? []));
      }
      setSaveError(null);
      setEditing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, nodeData]);

  const setValueAtPath = (obj: any, path: NodeData["path"] | undefined, value: any) => {
    if (!path || path.length === 0) return value;
    const lastKey = path[path.length - 1];
    const parent = path.slice(0, -1).reduce((acc: any, key: any) => {
      if (acc[key] == null) acc[key] = typeof key === "number" ? [] : {};
      return acc[key];
    }, obj);
    parent[lastKey] = value;
    return obj;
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
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button
                    size="xs"
                    onClick={async () => {
                      setSaveError(null);
                      try {
                        const fullJsonStr = useJson.getState().getJson();
                        const fullObj = JSON.parse(fullJsonStr || "{}");
                        let newValue: any;

                        try {
                          newValue = JSON.parse(editableContent);
                        } catch (e) {
                          newValue = editableContent;
                        }

                        const path = nodeData?.path ?? [];
                        const updated = JSON.parse(JSON.stringify(fullObj));
                        const resultObj = setValueAtPath(updated, path, newValue);

                        const newJsonString = JSON.stringify(resultObj, null, 2);

                        setContents({
                          contents: newJsonString,
                          hasChanges: true,
                          skipUpdate: false,
                        });
                        setJson(newJsonString);

                        setEditing(false);
                        onClose?.();
                      } catch (err: any) {
                        setSaveError(err?.message || "Failed to save");
                      }
                    }}
                  >
                    Save
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={() => {
                      setEditing(false);
                      setSaveError(null);
                      try {
                        const fullJson = JSON.parse(getJson());
                        const path = nodeData?.path ?? [];
                        const valueAtPath =
                          path && path.length > 0
                            ? path.reduce((acc: any, key: any) => acc?.[key], fullJson)
                            : fullJson;
                        setEditableContent(
                          typeof valueAtPath === "undefined"
                            ? normalizeNodeData(nodeData?.text ?? [])
                            : JSON.stringify(valueAtPath, null, 2)
                        );
                      } catch (e) {
                        setEditableContent(normalizeNodeData(nodeData?.text ?? []));
                      }
                    }}
                  >
                    Cancel
                  </Button>
                </>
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
                value={editableContent}
                onChange={e => setEditableContent(e.currentTarget.value)}
                minRows={6}
                autosize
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
        {saveError && (
          <Text color="red" fz="xs">
            {saveError}
          </Text>
        )}
      </Stack>
    </Modal>
  );
};
