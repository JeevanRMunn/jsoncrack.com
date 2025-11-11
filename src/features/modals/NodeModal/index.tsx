import React, { useState, useCallback } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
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

// Update JSON at the given path with new value
const updateJsonAtPath = (json: any, path: (string | number)[], newValue: any): any => {
  if (!path || path.length === 0) {
    return newValue;
  }

  const [head, ...tail] = path;
  
  if (tail.length === 0) {
    // Last key in path
    if (Array.isArray(json)) {
      const arr = [...json];
      arr[head as number] = newValue;
      return arr;
    } else {
      return {
        ...json,
        [head]: newValue,
      };
    }
  }

  // Recursively update nested path
  if (Array.isArray(json)) {
    const arr = [...json];
    arr[head as number] = updateJsonAtPath(json[head as number], tail, newValue);
    return arr;
  } else {
    return {
      ...json,
      [head]: updateJsonAtPath(json[head], tail, newValue),
    };
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setGraph = useGraph(state => state.setGraph);
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);
  
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedContent, setEditedContent] = useState("");

  // Initialize edited content when modal opens or node changes
  React.useEffect(() => {
    if (opened && nodeData) {
      setEditedContent(normalizeNodeData(nodeData.text ?? []));
      setIsEditMode(false);
    }
  }, [opened, nodeData]);

  const handleEdit = useCallback(() => {
    setIsEditMode(true);
  }, []);

  const handleCancel = useCallback(() => {
    setIsEditMode(false);
    if (nodeData) {
      setEditedContent(normalizeNodeData(nodeData.text ?? []));
    }
  }, [nodeData]);

  const handleSave = useCallback(() => {
    if (!nodeData || !nodeData.path) {
      toast.error("Unable to save: invalid node data");
      return;
    }

    try {
      // Parse the edited content
      const newValue = JSON.parse(editedContent);
      
      // Get current JSON and update it
      const currentJson = JSON.parse(getJson());
      const updatedJson = updateJsonAtPath(currentJson, nodeData.path, newValue);
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);

      // Update both the file contents and the JSON store
      setContents({ contents: updatedJsonString, hasChanges: true });
      useJson.getState().setJson(updatedJsonString);

      // Refresh the graph
      setGraph(updatedJsonString);

      setIsEditMode(false);
      toast.success("Node updated successfully!");
    } catch (error) {
      toast.error("Invalid JSON format. Please check your input.");
      console.error("Error saving node:", error);
    }
  }, [nodeData, editedContent, getJson, setContents, setGraph]);

  if (!nodeData) return null;

  const contentDisplay = normalizeNodeData(nodeData.text ?? []);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              {isEditMode ? "Edit Content" : "Content"}
            </Text>
            <Flex gap="xs" align="center">
              {!isEditMode && (
                <Button
                  size="s"
                  variant="dark"
                  onClick={handleEdit}
                >
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditMode ? (
              <Textarea
                value={editedContent}
                onChange={e => setEditedContent(e.currentTarget.value)}
                placeholder="Enter valid JSON"
                minRows={8}
                style={{ minWidth: 350, maxWidth: 600 }}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  },
                }}
              />
            ) : (
              <CodeHighlight
                code={contentDisplay}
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
            code={jsonPathToString(nodeData.path)}
            miw={350}
            mah={250}
            language="json"
            copyLabel="Copy to clipboard"
            copiedLabel="Copied to clipboard"
            withCopyButton
          />
        </ScrollArea.Autosize>
        
        {/* Action buttons */}
        {isEditMode && (
          <Group justify="flex-end" gap="sm" pt="sm">
            <Button
              size="s"
              color= "red"
              onClick={handleCancel}
            >
              Cancel
            </Button>
            <Button
              size="s"
              color = "green"
              onClick={handleSave}
            >
              Save
            </Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
