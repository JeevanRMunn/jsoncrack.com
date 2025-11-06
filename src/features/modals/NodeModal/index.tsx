import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  const updateNode = useJson(state => state.updateNode);

  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [editorValue, setEditorValue] = useState("");

  useEffect(() => {
    setEditing(false);
    setInputValue("");
  }, [nodeData?.path, opened]);

  useEffect(() => {
    if (editing && nodeData && nodeData.text && nodeData.text.length === 1) {
      setInputValue(String(nodeData.text[0].value ?? ""));
    }
  }, [editing, nodeData]);

  // when entering edit mode for object/array nodes, populate editorValue with full subtree
  useEffect(() => {
    if (editing && nodeData && nodeData.path && nodeData.path.length > 0) {
      try {
        const current = useJson.getState().json || "{}";
        const parsed = JSON.parse(current);
        let target: any = parsed;
        for (let i = 0; i < nodeData.path!.length; i++) {
          const seg = nodeData.path![i] as any;
          target = target?.[seg];
        }
        setEditorValue(typeof target === "object" ? JSON.stringify(target, null, 2) : String(target ?? ""));
      } catch (e) {
        setEditorValue("");
      }
    } else if (!editing) {
      setEditorValue("");
    }
  }, [editing, nodeData]);

  // editable for both primitive nodes and object/array nodes (we'll show appropriate editor)
  const isEditable = !!(nodeData && nodeData.text && nodeData.text.length >= 1);

  // debug: log node data when modal opens so we can inspect why edit UI may not show
  useEffect(() => {
    if (opened) {
      // eslint-disable-next-line no-console
      console.log("NodeModal opened: nodeData=", nodeData, "isEditable=", isEditable);
    }
  }, [opened, nodeData, isEditable]);

  const parseInput = (str: string) => {
    if (str === "null") return null;
    if (str === "true") return true;
    if (str === "false") return false;
    // number detection (reject leading zeros or other non-canonical forms)
    const num = Number(str);
    if (!Number.isNaN(num) && String(num) === str) return num;
    return str;
  };

  const handleSave = () => {
    if (!nodeData) return;
    try {
      let parsedValue: any;
      // if editing object/array (multi-line or editorValue present for objects), try to JSON.parse editorValue
      if (nodeData.text.length > 1 || (editorValue && editorValue.trim().startsWith("{") || editorValue.trim().startsWith("["))) {
        parsedValue = JSON.parse(editorValue);
      } else {
        parsedValue = parseInput(inputValue);
      }

      updateNode(nodeData.path, parsedValue);
      setEditing(false);
      // close the modal after save
      onClose && onClose();
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("Failed to save node value:", e);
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
            <Group>
              {isEditable && !editing && (
                <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )}
              {isEditable && editing && (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" variant="light" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditable && editing ? (
              nodeData && nodeData.text.length === 1 && nodeData.text[0].type !== "object" && nodeData.text[0].type !== "array" ? (
                <TextInput
                  value={inputValue}
                  onChange={e => setInputValue(e.currentTarget.value)}
                  placeholder={String(nodeData?.text?.[0]?.value ?? "")}
                />
              ) : (
                <Textarea value={editorValue} onChange={e => setEditorValue(e.currentTarget.value)} minRows={6} />
              )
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
