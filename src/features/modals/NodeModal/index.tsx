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
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>("{}");

  React.useEffect(() => {
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  }, [nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Flex align="center" gap="8px">
              <Text fz="xs" fw={500}>
                Content
              </Text>
              <Button
                size="xs"
                variant="subtle"
                onClick={() => {
                  // toggle edit mode; initialize edit value from node
                  setEditValue(normalizeNodeData(nodeData?.text ?? []));
                  setIsEditing(prev => !prev);
                }}
                disabled={!nodeData}
              >
                Edit
              </Button>
            </Flex>
            <CloseButton onClick={onClose} />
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
              <Textarea
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                minRows={6}
                autosize
                styles={{ input: { fontFamily: "monospace" } }}
              />
            )}
          </ScrollArea.Autosize>
          {isEditing && (
            <Group justify="right">
              <Button
                size="xs"
                onClick={async () => {
                  try {
                    const currentJson = getJson();
                    const parsed = JSON.parse(currentJson);

                    // determine new value: try JSON.parse, else treat as string
                    let newValue: any;
                    try {
                      newValue = JSON.parse(editValue);
                    } catch (err) {
                      newValue = editValue;
                    }

                    // helper: set at path
                    const setAtPath = (obj: any, path?: NodeData["path"], valueToSet?: any) => {
                      if (!path || path.length === 0) return valueToSet;
                      const copy = Array.isArray(obj) ? [...obj] : { ...obj };
                      let cur: any = copy;
                      for (let i = 0; i < path.length - 1; i++) {
                        const key = path[i];
                        if (typeof key === "number") {
                          if (!Array.isArray(cur[key])) cur[key] = {};
                          cur = cur[key];
                        } else {
                          if (cur[key] === undefined) cur[key] = {};
                          cur = cur[key];
                        }
                      }
                      const last = path[path.length - 1];
                      if (typeof last === "number") cur[Number(last)] = valueToSet;
                      else cur[last as string] = valueToSet;
                      return copy;
                    };

                    const updated = setAtPath(parsed, nodeData?.path, newValue);
                    const jsonStr = JSON.stringify(updated, null, 2);

                    // update both editor contents and global json
                    await setContents({ contents: jsonStr });
                    setJson(jsonStr);

                    setIsEditing(false);
                  } catch (error) {
                    console.warn("Failed to save node edit", error);
                  }
                }}
              >
                Save
              </Button>
              <Button
                size="xs"
                variant="subtle"
                onClick={() => {
                  setEditValue(normalizeNodeData(nodeData?.text ?? []));
                  setIsEditing(false);
                }}
              >
                Cancel
              </Button>
            </Group>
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
