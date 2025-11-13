import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Button, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { applyEdits, parseTree, modify } from "jsonc-parser";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import { toast } from "react-hot-toast";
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

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState("");

  React.useEffect(() => {
    setValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
  }, [nodeData]);

  const handleSave = () => {
    try {
      const original = getJson();
      const tree = parseTree(original);
      if (!tree) throw new Error("Invalid original JSON");

      // compute edits by replacing the node at path with the new parsed value
      const path = nodeData?.path ?? [];
      const newValue = JSON.parse(value);

      const edits = modify(original, path, newValue, {
        formattingOptions: { insertSpaces: true, tabSize: 2 },
      });

      const newJson = applyEdits(original, edits);
      // update editor contents and json state
      setContents({ contents: newJson, hasChanges: true });
      useJson.getState().setJson(newJson);
      toast.success("Node updated");
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update node. Ensure JSON is valid.");
    }
  };

  const handleCancelEdit = () => {
    setValue(normalizeNodeData(nodeData?.text ?? []));
    setEditing(false);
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

          {!editing ? (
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
              value={value}
              onChange={e => setValue(e.currentTarget.value)}
              minRows={6}
              maxRows={20}
              autosize
            />
          )}

          <Flex justify="flex-end">
            {!editing ? (
              <Button size="xs" onClick={() => setEditing(true)}>
                Edit
              </Button>
            ) : (
              <>
                <Button size="xs" color="gray" onClick={handleCancelEdit}>
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave}>
                  Save
                </Button>
              </>
            )}
          </Flex>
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
