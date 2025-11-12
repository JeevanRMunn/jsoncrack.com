import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import { setJsonValue } from "../../editor/views/GraphView/CustomNode/editHelpers";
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
  const [editingValue, setEditingValue] = React.useState("");

  React.useEffect(() => {
    if (!nodeData) return setEditingValue("");
    // load subtree from global json using path
    const jsonStr = useJson.getState().json || "";
    try {
      const parsed = jsonStr ? JSON.parse(jsonStr) : null;
      let subtree: any = parsed;
      if (nodeData.path && nodeData.path.length > 0) {
        subtree = nodeData.path.reduce((acc: any, seg: any) => (acc ? acc[seg] : undefined), parsed as any);
      }
      if (typeof subtree === "undefined") subtree = null;
      const text = typeof subtree === "string" || typeof subtree === "number" || typeof subtree === "boolean" || subtree === null ? JSON.stringify(subtree) : JSON.stringify(subtree, null, 2);
      setEditingValue(text);
    } catch (err) {
      setEditingValue(normalizeNodeData(nodeData?.text ?? []));
    }
  }, [nodeData]);

  const handleSave = () => {
    if (!nodeData) return onClose();
    // attempt to parse value to determine type
    let parsed: any = null;
    try {
      parsed = JSON.parse(editingValue);
    } catch (err) {
      // if parse fails, treat as string
      parsed = editingValue;
    }
    const type = Array.isArray(parsed) ? "array" : typeof parsed;
    setJsonValue(nodeData.path, null, editingValue, type as any);
    onClose();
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
          <ScrollArea.Autosize mah={400} maw={800}>
            <Textarea
              minRows={6}
              value={editingValue}
              onChange={e => setEditingValue(e.currentTarget.value)}
              autosize
            />
          </ScrollArea.Autosize>
          <Flex gap="sm">
            <Button onClick={handleSave}>Save</Button>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
          </Flex>
        </Stack>
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={600}>
          <Text fz="xs">{jsonPathToString(nodeData?.path)}</Text>
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
