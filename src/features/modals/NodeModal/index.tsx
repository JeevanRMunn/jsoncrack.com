import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { parse, modify, applyEdits } from "jsonc-parser";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const json = useJson(state => state.json);

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setError(null);
    setEditing(false);
    if (!nodeData) return setValue("");

    // initialize editor value as valid JSON
    if (nodeData.text.length === 1 && !nodeData.text[0].key) {
      setValue(JSON.stringify(nodeData.text[0].value));
      return;
    }

    // object-like node: build object from rows
    const obj: Record<string, any> = {};
    nodeData.text.forEach(row => {
      if (row.key && row.type !== "array" && row.type !== "object") {
        obj[row.key] = row.value;
      }
    });
    setValue(JSON.stringify(obj, null, 2));
  }, [nodeData, opened]);

  const handleSave = () => {
    setError(null);
    if (!nodeData) return;
    try {
      const parsed = parse(value);

      const path = nodeData.path ?? [];
      const edits = modify(json, path, parsed, {
        formattingOptions: { insertSpaces: true, tabSize: 2 },
      });
      const newJson = applyEdits(json, edits);
      useJson.getState().setJson(newJson);
      setEditing(false);
      onClose?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleCancel = () => {
    setError(null);
    setEditing(false);
    // revert to initial value
    if (!nodeData) return setValue("");
    if (nodeData.text.length === 1 && !nodeData.text[0].key) {
      setValue(JSON.stringify(nodeData.text[0].value));
      return;
    }
    const obj: Record<string, any> = {};
    nodeData.text.forEach(row => {
      if (row.key && row.type !== "array" && row.type !== "object") {
        obj[row.key] = row.value;
      }
    });
    setValue(JSON.stringify(obj, null, 2));
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <CloseButton onClick={onClose} />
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
                minRows={8}
                value={value}
                onChange={e => setValue(e.currentTarget.value)}
                styles={{ input: { fontFamily: "monospace" } }}
              />
            )}
          </ScrollArea.Autosize>

          <Flex justify="flex-end" gap="xs">
            {!editing ? (
              <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                Edit
              </Button>
            ) : (
              <>
                <Button size="xs" color="red" variant="subtle" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave}>
                  Save
                </Button>
              </>
            )}
          </Flex>

          {error && (
            <Text fz="xs" color="red">
              {error}
            </Text>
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
