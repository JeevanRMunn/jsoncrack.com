import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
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
  const currentJson = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);
  const setContents = useFile(state => state.setContents);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const nodes = useGraph(state => state.nodes);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState("");

  const handleEditClick = () => {
    setEditedContent(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      // Parse the edited content to validate it's valid JSON
      const editedData = JSON.parse(editedContent);

      // Parse current JSON
      const currentJsonObj = JSON.parse(currentJson);
      const path = nodeData?.path ?? [];

      // Navigate to the correct location in the JSON and update it
      let target = currentJsonObj;
      for (let i = 0; i < path.length - 1; i++) {
        target = target[path[i]];
      }

      // Update the value at the path
      if (path.length > 0) {
        target[path[path.length - 1]] = editedData;
      } else {
        // If no path (root node), replace entire JSON
        Object.assign(currentJsonObj, editedData);
      }

      // Update both stores - useFile will update the editor, useJson will update the graph
      const updatedJsonString = JSON.stringify(currentJsonObj, null, 2);
      setJson(updatedJsonString);
      setContents({ contents: updatedJsonString });

      // Refresh the selected node from the updated graph
      // The node ID should remain the same, but the content will be updated
      if (nodeData?.id) {
        const updatedNode = nodes.find(n => n.id === nodeData.id);
        if (updatedNode) {
          setSelectedNode(updatedNode);
        }
      }

      setIsEditing(false);
    } catch (error) {
      alert("Invalid JSON format. Please check your input.");
      console.error("JSON parse error:", error);
    }
  };

  const handleCancel = () => {
    setEditedContent("");
    setIsEditing(false);
  };

  // Update selectedNode when nodes change (after save)
  useEffect(() => {
    if (nodeData?.id) {
      const updatedNode = nodes.find(n => n.id === nodeData.id);
      if (updatedNode && JSON.stringify(updatedNode) !== JSON.stringify(nodeData)) {
        setSelectedNode(updatedNode);
      }
    }
  }, [nodes, nodeData, setSelectedNode]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {!isEditing ? (
                <Button size="xs" color="blue" variant="light" onClick={handleEditClick}>
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          {!isEditing ? (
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
              value={editedContent}
              onChange={e => setEditedContent(e.currentTarget.value)}
              placeholder="Enter valid JSON"
              minRows={8}
              maxRows={12}
              styles={{
                input: {
                  fontFamily: "monospace",
                  fontSize: "12px",
                },
              }}
            />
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
