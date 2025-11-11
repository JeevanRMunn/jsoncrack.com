import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea, Alert } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { MdWarning } from "react-icons/md";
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

// Deep merge helper: merges source into target recursively for objects.
// Arrays are replaced entirely by source.
const deepMerge = (target: any, source: any): any => {
  if (Array.isArray(target) || Array.isArray(source)) {
    // For arrays, prefer the source (editing array elements is complex)
    return source;
  }
  if (typeof target === "object" && target !== null && typeof source === "object" && source !== null) {
    const result: any = { ...target };
    for (const key of Object.keys(source)) {
      const srcVal = source[key];
      const tgtVal = result[key];
      if (typeof srcVal === "object" && srcVal !== null && typeof tgtVal === "object" && tgtVal !== null && !Array.isArray(srcVal) && !Array.isArray(tgtVal)) {
        result[key] = deepMerge(tgtVal, srcVal);
      } else {
        result[key] = srcVal;
      }
    }
    return result;
  }
  return source;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Initialize edit value when entering edit mode
  const handleEditClick = () => {
    try {
      const content = normalizeNodeData(nodeData?.text ?? []);
      setEditValue(content);
      setIsEditing(true);
      setError(null);
    } catch (err) {
      setError("Failed to start editing");
    }
  };

  // Save the edited content
  const handleSave = () => {
    try {
      if (!nodeData?.path) {
        setError("Unable to determine node path");
        return;
      }

      // Validate JSON
      let newValue: any;
      try {
        newValue = JSON.parse(editValue);
      } catch {
        setError("Invalid JSON format");
        return;
      }

      // Parse current JSON
      const json = JSON.parse(contents);

      // Navigate to parent and update
      let current = json;
      const path = nodeData.path;

      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }

      // Update the value
      if (path.length > 0) {
        const key = path[path.length - 1];
        const existing = current[key];
        // If both existing and newValue are objects, merge instead of replace
        if (typeof existing === "object" && existing !== null && typeof newValue === "object" && newValue !== null && !Array.isArray(existing) && !Array.isArray(newValue)) {
          current[key] = deepMerge(existing, newValue);
        } else {
          // For primitives or arrays, just replace
          current[key] = newValue;
        }
      }

      // Update the file contents
      const updatedJson = JSON.stringify(json, null, 2);
      setContents({ contents: updatedJson, hasChanges: true });
      
      setIsEditing(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    }
  };

  // Cancel editing
  const handleCancel = () => {
    setIsEditing(false);
    setEditValue("");
    setError(null);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              {isEditing ? "Edit Content" : "Content"}
            </Text>
            <CloseButton onClick={onClose} />
          </Flex>
          
          {isEditing ? (
            // Editable textarea
            <>
              <Textarea
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                placeholder="Enter valid JSON"
                minRows={6}
                maxRows={15}
                styles={{
                  input: {
                    fontFamily: "monospace",
                    fontSize: "12px",
                  },
                }}
              />
              {error && (
                <Alert icon={<MdWarning size={16} />} color="red" variant="light">
                  {error}
                </Alert>
              )}
              <Group justify="flex-end" mt="sm">
                <Button variant="default" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button color="blue" onClick={handleSave}>
                  Save
                </Button>
              </Group>
            </>
          ) : (
            // Read-only code highlight
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
          )}
        </Stack>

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

        {!isEditing && (
          <Group justify="flex-end" mt="md">
            <Button onClick={onClose} variant="default">
              Close
            </Button>
            <Button onClick={handleEditClick} color="blue">
              Edit
            </Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
};
