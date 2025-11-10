import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import { parseTree, findNodeAtLocation } from "jsonc-parser";
import { contentToJson } from "../../../lib/utils/jsonAdapter";
import { toast } from "react-hot-toast";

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
  const [editMode, setEditMode] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const getContents = useFile(state => state.getContents);
  const setContents = useFile(state => state.setContents);
  const getFormat = useFile(state => state.getFormat);

  // Reset edit state when modal closes (clicking outside or X button)
  React.useEffect(() => {
    if (!opened) {
      setEditMode(false);
      setEditValue("");
    }
  }, [opened]);

  const handleStartEdit = () => {
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditValue("");
  };

  const handleSaveEdit = async () => {
    try {
      // First validate the snippet itself is valid JSON
      try {
        JSON.parse(editValue);
      } catch (e) {
        toast.error("Please enter valid JSON");
        return; // Keep modal open in edit mode so user can fix the JSON
      }

      // Parse the full document to find the node to be edited
      const contents = getContents();
      const tree = parseTree(contents);

      // If no path available, replace whole document
      let start = 0;
      let length = contents.length;

      if (nodeData?.path && tree) {
        // Find the node in the tree using the path
        const found = findNodeAtLocation(tree, nodeData.path as any);
        if (found && typeof found.offset === "number" && typeof found.length === "number") {
          start = found.offset; // where the node starts
          length = found.length; // how long the node is
        }
      }

      const newContents = contents.slice(0, start) + editValue + contents.slice(start + length);

      // validate the full document according to current format
      await contentToJson(newContents, getFormat());

      // If valid, update global contents which will drive the editor and graph
      setContents({ contents: newContents, hasChanges: true });
      setEditMode(false);
      setEditValue("");
      onClose();
    } catch (error: any) {
      const message = typeof error === "string" ? error : error?.message ?? "Failed to apply edit";
      toast.error(message);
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
            <Flex gap="xs">
              {!editMode && (
                <Button size="xs" variant="outline" onClick={handleStartEdit}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          {!editMode && (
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

          {editMode && (
            <ScrollArea.Autosize mah={350} maw={600}>
              <Flex justify="flex-end" gap="xs" style={{ marginBottom: 12 }}>
                <Button 
                  size="xs"
                  variant="filled"
                  color="green"
                  onClick={handleSaveEdit}
                >
                  Save
                </Button>
                <Button size="xs" variant="default" onClick={handleCancelEdit}>
                  Cancel
                </Button>
              </Flex>
              <Textarea
                minRows={12}
                value={editValue}
                onChange={e => setEditValue(e.currentTarget.value)}
                styles={{ 
                  input: { 
                    fontFamily: "monospace", 
                    fontSize: 13,
                    minHeight: "125px",
                    padding: "12px"
                  } 
                }}
              />
            </ScrollArea.Autosize>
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
