import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import type { NodeType } from "jsonc-parser";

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
}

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
    const getContents = useFile(state => state.getContents);

    const [editMode, setEditMode] = useState(false);
    const [editValue, setEditValue] = useState(() => normalizeNodeData(nodeData?.text ?? []));
    const [originalValue, setOriginalValue] = useState(editValue);

    React.useEffect(() => {
      // Reset edit value when node changes or modal opens
      if (opened && nodeData) {
        const val = normalizeNodeData(nodeData.text ?? []);
        setEditValue(val);
        setOriginalValue(val);
        setEditMode(false);
      }
    }, [opened, nodeData]);

    const handleEdit = () => setEditMode(true);
    const handleCancel = () => {
      setEditValue(originalValue);
      setEditMode(false);
    };
    const handleSave = () => {
      try {
        // Parse edited value
        const parsed = JSON.parse(editValue);
        // Update node visualization (selectedNode)
        if (nodeData) {
          // Update the node's text
          const newText = Object.entries(parsed).map(([key, value]) => {
            let type: NodeType;
            if (value === null) type = "null";
            else if (Array.isArray(value)) type = "array";
            else if (typeof value === "object") type = "object";
            else if (typeof value === "string") type = "string";
            else if (typeof value === "number") type = "number";
            else if (typeof value === "boolean") type = "boolean";
            else type = "string";
            return {
              key,
              value: typeof value === "string" || typeof value === "number" || value === null ? value : JSON.stringify(value),
              type,
            };
          });
          const updatedNode = { ...nodeData, text: newText };
          setSelectedNode(updatedNode);
        }
        // Update main JSON (left side)
        // Find the node's path in the JSON and update it
        const jsonPath = nodeData?.path;
        if (jsonPath) {
          const contents = getContents();
          let json = JSON.parse(contents);
          // Traverse the path to set the new value
          let ref = json;
          for (let i = 0; i < jsonPath.length - 1; i++) {
            ref = ref[jsonPath[i]];
          }
          ref[jsonPath[jsonPath.length - 1]] = parsed;
          setContents({ contents: JSON.stringify(json, null, 2) });
        }
        setEditMode(false);
      } catch (e) {
        // Optionally show error
        alert("Invalid JSON");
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
            <CloseButton onClick={onClose} />
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {editMode ? (
              <Textarea
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                minRows={6}
                autosize
                styles={{ input: { fontFamily: 'monospace' } }}
              />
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
          {/* Button Row */}
          <Flex justify="end" gap="xs" mt="xs">
            {!editMode ? (
              <Button variant="default" onClick={handleEdit}>Edit</Button>
            ) : (
              <>
                <Button variant="filled" color="blue" onClick={handleSave}>Save</Button>
                <Button variant="subtle" color="gray" onClick={handleCancel}>Cancel</Button>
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
