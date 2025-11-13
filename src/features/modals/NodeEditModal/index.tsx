import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, TextInput, Textarea, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import { contentToJson, jsonToContent } from "../../../lib/utils/jsonAdapter";
import { useModal } from "../../../store/useModal";

//NOTES: WHen modal opens, populate local state with current node values
//then edit --> save JSON --> update visualizer

export const NodeEditModal = ({ opened, onClose }: ModalProps) => {
    //

  const format = useFile(state => state.format);
  const contents = useFile(state => state.contents);
  const nodeData = useGraph(state => state.selectedNode);
  //Straight from options Menu setVisible 
  const setVisible = useModal(state => state.setVisible);


  //store temp values
  const [editedValues, setEditedValues] = React.useState<Record<string, string>>({});
//when node changes ---> populate editedValues with change--> 
  React.useEffect(() => {
  if (!nodeData) return;

  const initial = Object.fromEntries(
    nodeData.text
      .filter(nodeField => nodeField.type !== "object" && nodeField.type !== "array")
      .map((nodeField, idx) => [nodeField.key ?? String(idx), String(nodeField.value ?? "")])
  );

  setEditedValues(initial);
}, [nodeData]);


//When input DOES change --> update local state 
//Bug with empty node (fixed: root )
  const handleInputChange = (key: string | null, v: string) => {
    const id = key ?? "__root";
    setEditedValues(prev => ({ ...prev, [id]: v }));
  };

const handleSave = async () => {
  if (!nodeData) return;

  try {
    // Convert file contents to JSON
    const root = (await contentToJson(contents, format)) as any;
    const path = nodeData.path ?? [];
    let target = root;

    // Navigate to the current node's path
    if (path.length) {
      for (const segment of path) {
        target = target?.[segment as any];
      }
    }

    //https://www.freecodecamp.org/news/how-to-parse-json-in-python-with-examples/
    
    Object.entries(editedValues).forEach(async ([old, val]) => {
      const isRoot = old === "__root";
      const nodeField = nodeData.text.find((r, idx) => (r.key ?? String(idx)) === (isRoot ? null : old));
      const nodeFieldType = nodeField?.type;

      // Parse numbers, booleans, null
      let newValue: any = val;
      if (nodeFieldType === "number" || nodeFieldType === "boolean" || val === "null") {
        try {
          newValue = JSON.parse(val);
        } catch {
          newValue = val;
        }
      }

      // root or target
      if (isRoot) {
        if (!path.length) {
          const newContent = await jsonToContent(JSON.stringify(newValue), format);
          useFile.getState().setContents({ contents: newContent });
        } else {
          let cursor = root;
          for (let i = 0; i < path.length - 1; i++) cursor = cursor[path[i] as any];
          cursor[path[path.length - 1] as any] = newValue;
          const newContent = await jsonToContent(JSON.stringify(root), format);
          useFile.getState().setContents({ contents: newContent });
        }
      } else if (target && typeof target === "object") {
        target[old as any] = newValue;
      }
    });

    // Save root if any non-root values exist
    if (Object.keys(editedValues).some(k => k !== "__root")) {
      const newContent = await jsonToContent(JSON.stringify(root), format);
      useFile.getState().setContents({ contents: newContent });
    }

    // Update JSON state for viewer
    try {
      const latest = useFile.getState().contents;
      const parsed = await contentToJson(latest, format);
      useJson.getState().setJson(JSON.stringify(parsed, null, 2));
    } catch {}

    setVisible("NodeEditModal", false);
    setVisible("NodeModal", true);
  } catch (err) {
    console.warn("Failed to save edited node values", err);
  }
};

//When cancel just make it invsible 
  const onCancel = () => {
    setVisible("NodeEditModal", false);
    setVisible("NodeModal", true);
  };

  return (
  <Modal opened={opened} size="auto" centered withCloseButton={false} onClose={onCancel}>
    <Stack pb="sm" gap="sm">
      {/* Header */}
      <Stack gap="xs">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>Edit Content</Text>
          <CloseButton onClick={onCancel} />
        </Flex>

        {/* Editable Fields */}
        <ScrollArea.Autosize mah={250} maw={600}>
          <Stack gap="xs">
            {nodeData && nodeData.text.length ? (
              nodeData.text.map((nodeField, idx) => {
                if (nodeField.type === "object" || nodeField.type === "array") {
                  const display = nodeField.key
                    ? `${nodeField.key}: ${nodeField.type === "object" ? `{${nodeField.childrenCount} keys}` : `[${nodeField.childrenCount} items]`}`
                    : nodeField.type;

                  return <Text key={idx} fz="xs" c="dimmed">{display}</Text>;
                }

                const key = nodeField.key ?? null;
                const id = key ?? String(idx);
                const v = editedValues[id] ?? String(nodeField.value ?? "");

                if (!key && nodeData.text.length === 1) {
                  return (
                    <Textarea
                      key={id}
                      minRows={3}
                      label="Value"
                      value={v}
                      onChange={e => handleInputChange(null, e.currentTarget.value)}
                      styles={{ input: { fontFamily: "monospace" } }}
                    />
                  );
                }

                return (
                  <TextInput
                    key={id}
                    label={key ?? `item ${idx}`}
                    value={v}
                    onChange={e => handleInputChange(key, e.currentTarget.value)}
                  />
                );
              })
            ) : (
              <Text fz="xs" c="dimmed">No editable content</Text>
            )}
          </Stack>
        </ScrollArea.Autosize>
      </Stack>

      {/* Action Buttons */}
      <Flex justify="flex-end" gap="sm">
        <Button variant="default" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={handleSave}>Save</Button>
      </Flex>
    </Stack>
  </Modal>
);
}
export default NodeEditModal;
