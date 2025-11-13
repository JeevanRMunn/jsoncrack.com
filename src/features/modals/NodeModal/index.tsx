import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import {Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput,} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { jsonToContent } from "../../../lib/utils/jsonAdapter";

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
const jsonPathToString = (path?: (string | number)[]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg =>
    typeof seg === "number" ? seg : `"${seg}"`
  );
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);
  const setContents = useFile(state => state.setContents);
  const format = useFile(state => state.format);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("");

  useEffect(() => {
    if (nodeData) {
      const nameRow = nodeData.text.find(r => r.key === "name");
      const colorRow = nodeData.text.find(r => r.key === "color");
      setName(nameRow?.value != null ? String(nameRow.value) : "");
      setColor(colorRow?.value != null ? String(colorRow.value) : "");
    }
    setEditing(false);
  }, [nodeData, opened]);

  const handleSave = async () => {
    if (!json || !nodeData) return;

    const parsed = JSON.parse(json);
    let ref: any = parsed;

    for (const segment of nodeData.path ?? []) ref = ref[segment];

    ref.name = name;
    ref.color = color;

    const updated = JSON.stringify(parsed, null, 2);
    const formatted = await jsonToContent(updated, format);

    await setContents({ contents: formatted });

    const updatedText = nodeData.text.map(row =>
      row.key === "name" ? { ...row, value: name }
      : row.key === "color" ? { ...row, value: color }
      : row
    );

    useGraph.getState().setSelectedNode({ ...nodeData, text: updatedText });
    setEditing(false);
  };

  if (!nodeData) return null;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">

        {!editing ? (
          <>
            <Stack gap="xs">
              <Flex justify="space-between" align="center">
                <Text fz="xs" fw={500}>
                  Content
                </Text>

                <Flex gap="xs" align="center">
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Button>
                  <CloseButton onClick={onClose} />
                </Flex>
              </Flex>

              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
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
          </>
        ) : (
          <>
            <Flex justify="space-between" align="center">
              <Text fz="xs" fw={500}>
                Edit Node
              </Text>
              <CloseButton onClick={onClose} />
            </Flex>

            <TextInput label="Name" value={name} onChange={e => setName(e.target.value)} />
            <TextInput label="Color" value={color} onChange={e => setColor(e.target.value)} />

            <Flex gap="xs" justify="flex-end">
              <Button size="xs" variant="default" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button size="xs" onClick={handleSave}>
                Save
              </Button>
            </Flex>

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
          </>
        )}

      </Stack>
    </Modal>
  );
};
