import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "/Users/thomas/UF/PycharmProjects/jsoncrack.com/src/store/useJson"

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

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const deepMerge = (target: any, source: any): any => {
  if (Array.isArray(target) && Array.isArray(source)) {
    // Replace arrays completely
    return source;
  } else if (isObject(target) && isObject(source)) {
    const merged = { ...target };
    for (const key in source) {
      merged[key] = deepMerge(target[key], source[key]);
    }
    return merged;
  } else {
    // Primitive — replace
    return source;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState("");


  const handleEdit = () => {
    setIsEditing(true);
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
  };

  const { json, setJson } = useJson.getState();

  const handleSave = () => {
    if (!nodeData) return;

    try {
      const updatedJson = JSON.parse(editedContent);
      const path = nodeData.path ?? [];

      const jsonObject = JSON.parse(json);
      let target: any = jsonObject;

      // Traverse to target object
      for (let i = 0; i < path.length - 1; i++) {
        const key = path[i];
        target = target[key];
      }

      const lastKey = path[path.length - 1];

      // Merge intelligently instead of overwriting everything
      target[lastKey] = deepMerge(target[lastKey], updatedJson);

      const newJson = JSON.stringify(jsonObject, null, 2);

      // Update global JSON and graph
      setJson(newJson);
      useGraph.getState().setGraph(newJson);

      setIsEditing(false);
    } catch (error) {
      console.error("Invalid JSON:", error);
      alert("Invalid JSON format. Please fix the errors and try again.");
    }
  };
  

  const handleCancel = () => {
    setIsEditing(false);
    setEditedContent("");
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
            {isEditing ? (
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                autosize
                minRows={5}
                maxRows={10}
              />) : (
            <CodeHighlight
              code={normalizeNodeData(nodeData?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
            )}
          </ScrollArea.Autosize>
          <Flex justify="flex-end" gap="sm">
            {isEditing ? (
              <>
                <Button size="xs" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave}>
                  Save
                </Button>
              </>
            ) : (
              <Button size="xs" onClick={handleEdit}>
                Edit
              </Button>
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
