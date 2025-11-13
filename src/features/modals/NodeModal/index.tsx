import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  const setContents = useFile(state => state.setContents);
  
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState("");
  const [originalContent, setOriginalContent] = React.useState("");

  // Initialize edited content when modal opens or node changes
  React.useEffect(() => {
    if (opened && nodeData) {
      const content = normalizeNodeData(nodeData?.text ?? []);
      setEditedContent(content);
      setOriginalContent(content);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEditStart = () => {
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      const raw = useFile.getState().contents;
      const json = JSON.parse(raw);
      const path = nodeData?.path ?? [];
      
      // Parse the edited content
      const parsedVal = JSON.parse(editedContent);
      
      if (!path || path.length === 0) {
        // Replace root
        setContents({ contents: JSON.stringify(parsedVal, null, 2) });
      } else {
        // Navigate to the target node
        let target: any = json;
        for (let i = 0; i < path.length; i++) {
          target = target[path[i] as any];
        }
        
        // If the target is an object (not array or nested primitive), 
        // merge the edited properties with existing ones to preserve all fields
        if (typeof target === "object" && target !== null && !Array.isArray(target)) {
          // Merge: update edited properties but keep unedited ones
          const mergedVal = typeof parsedVal === "object" && parsedVal !== null && !Array.isArray(parsedVal)
            ? { ...target, ...parsedVal }
            : parsedVal;
          
          // Navigate to parent and update
          let parent: any = json;
          for (let i = 0; i < path.length - 1; i++) {
            parent = parent[path[i] as any];
          }
          const last = path[path.length - 1];
          parent[last] = mergedVal;
        } else {
          // For non-object values or arrays, replace directly
          let parent: any = json;
          for (let i = 0; i < path.length - 1; i++) {
            parent = parent[path[i] as any];
          }
          const last = path[path.length - 1];
          parent[last] = parsedVal;
        }
        
        setContents({ contents: JSON.stringify(json, null, 2) });
      }
      
      setIsEditing(false);
      onClose();
    } catch (err) {
      // Show error or keep in edit mode
      console.error("Failed to save:", err);
    }
  };

  const handleCancel = () => {
    setEditedContent(originalContent);
    setIsEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {!isEditing && (
                <Button size="xs" variant="subtle" onClick={handleEditStart}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={editedContent}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                value={editedContent}
                onChange={e => setEditedContent(e.currentTarget.value)}
                placeholder="Edit content..."
                minRows={6}
                maxRows={12}
                style={{ fontFamily: "monospace", fontSize: 12 }}
              />
            )}
          </ScrollArea.Autosize>
        </Stack>
        
        {isEditing && (
          <Flex gap="xs" justify="flex-end">
            <Button size="xs" variant="default" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" onClick={handleSave}>
              Save
            </Button>
          </Flex>
        )}
        
        {!isEditing && (
          <>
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
          </>
        )}
      </Stack>
    </Modal>
  );
};
