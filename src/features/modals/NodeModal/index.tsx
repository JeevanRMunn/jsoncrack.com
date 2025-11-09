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
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.json);

  const [editing, setEditing] = React.useState(false);
  const [nameValue, setNameValue] = React.useState("");
  const [colorValue, setColorValue] = React.useState("");

  React.useEffect(() => {
    if (!nodeData) return;
    // populate edit fields from nodeData
    const nameRow = nodeData.text.find(r => r.key === "name");
    const colorRow = nodeData.text.find(r => r.key === "color");
    setNameValue(nameRow ? String(nameRow.value ?? "") : "");
    setColorValue(colorRow ? String(colorRow.value ?? "") : "");
  }, [nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group>
              {!editing && (
                <Button size="xs" color="blue" variant="light" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {editing && (
                <Button size="xs" color="blue" variant="light" onClick={() => {
                  // toggle off edit mode (acts like cancel)
                  // reset values
                  const nameRow = nodeData?.text.find(r => r.key === "name");
                  const colorRow = nodeData?.text.find(r => r.key === "color");
                  setNameValue(nameRow ? String(nameRow.value ?? "") : "");
                  setColorValue(colorRow ? String(colorRow.value ?? "") : "");
                  setEditing(false);
                }}>
                  Cancel
                </Button>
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
              <Stack>
                <TextInput
                  label="Name"
                  value={nameValue}
                  onChange={e => setNameValue(e.currentTarget.value)}
                  data-autofocus
                />
                <TextInput
                  label="Color"
                  value={colorValue}
                  onChange={e => setColorValue(e.currentTarget.value)}
                />
                <Group justify="right">
                  <Button size="xs" variant="outline" onClick={() => {
                    // Cancel: reset and exit edit mode
                    const nameRow = nodeData?.text.find(r => r.key === "name");
                    const colorRow = nodeData?.text.find(r => r.key === "color");
                    setNameValue(nameRow ? String(nameRow.value ?? "") : "");
                    setColorValue(colorRow ? String(colorRow.value ?? "") : "");
                    setEditing(false);
                  }}>
                    Cancel
                  </Button>
                  <Button size="xs" onClick={async () => {
                    // Save: update JSON at node path
                    try {
                      const parsed = JSON.parse(getJson);
                      const path = nodeData?.path ?? [];

                      // navigate to the target object using path
                      let target: any = parsed;
                      for (let i = 0; i < (path?.length ?? 0); i++) {
                        const seg = path![i] as any;
                        target = target?.[seg];
                        if (typeof target === 'undefined') break;
                      }

                      if (target && typeof target === 'object') {
                        // apply values
                        if (nameValue !== undefined) target['name'] = nameValue;
                        if (colorValue !== undefined) target['color'] = colorValue;

                        const newContents = JSON.stringify(parsed, null, 2);
                        // update editor contents which will propagate to live view
                        setContents({ contents: newContents });

                        // immediately update selected node so modal shows new values
                        if (nodeData) {
                          const updatedText = nodeData.text.map(r => {
                            if (r.key === "name") return { ...r, value: nameValue };
                            if (r.key === "color") return { ...r, value: colorValue };
                            return r;
                          });

                          setSelectedNode({ ...nodeData, text: updatedText });
                        }

                        setEditing(false);
                      }
                    } catch (err) {
                      console.error(err);
                    }
                  }}>
                    Save
                  </Button>
                </Group>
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
