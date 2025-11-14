import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";

// Convert NodeData rows into a flat JSON object (ignoring children arrays/objects)
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
  nodeRows.forEach(row => {
    if (row.type !== "array" && row.type !== "object" && row.key) {
      obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

// Convert node path to JSONPath string
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

// Helper to update JSON at path
const updateJsonAtPath = (jsonObj: any, path: (string | number)[], newValue: any) => {
  if (!path || path.length === 0) return newValue;
  const copy = { ...jsonObj };
  let target = copy;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (typeof target[key] !== "object" || target[key] === null) target[key] = {};
    target = target[key];
  }
  target[path[path.length - 1]] = newValue;
  return copy;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [editableJson, setEditableJson] = useState("");

  useEffect(() => {
    if (nodeData) {
      setEditableJson(normalizeNodeData(nodeData.text ?? []));
      setIsEditing(false);
    }
  }, [nodeData]);

  const handleEdit = () => setIsEditing(true);

  const handleCancel = () => {
    setEditableJson(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  };

  const handleSave = () => {
    if (!nodeData) return;
    try {
      const parsed = JSON.parse(editableJson);

      // Get current global JSON object
      const currentJson = JSON.parse(useJson.getState().json);

      // Update value at node path
      const updatedJson = updateJsonAtPath(currentJson, nodeData.path ?? [], parsed);

      // Save updated JSON via useJson — this automatically updates the graph too
      useJson.getState().setJson(JSON.stringify(updatedJson, null, 2));

      setIsEditing(false);
      onClose?.();
    } catch (e) {
      alert("Invalid JSON. Please fix errors before saving.");
    }
  };

  if (!nodeData) return null;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>Content</Text>
            <CloseButton onClick={onClose} />
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={editableJson}
                onChange={e => setEditableJson(e.currentTarget.value)}
                minRows={6}
                maxRows={12}
                autosize
              />
            ) : (
              <CodeHighlight
                code={editableJson}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            )}
          </ScrollArea.Autosize>

          <Flex gap="sm">
            {!isEditing && <Button size="xs" onClick={handleEdit}>Edit</Button>}
            {isEditing && (
              <>
                <Button size="xs" color="green" onClick={handleSave}>Save</Button>
                <Button size="xs" color="red" onClick={handleCancel}>Cancel</Button>
              </>
            )}
          </Flex>
        </Stack>

        <Text fz="xs" fw={500}>JSON Path</Text>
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


