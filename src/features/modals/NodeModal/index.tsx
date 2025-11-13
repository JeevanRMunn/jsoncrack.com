import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, ActionIcon } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { MdEdit } from "react-icons/md";
import { updateJsonByPath, parseValue } from "../../../lib/utils/nodeUpdater";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import { EditInput } from "../../editor/views/GraphView/CustomNode/EditInput";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

/**
 * Get value at a given path in a nested object
 */
const getValueAtPath = (obj: any, path: (string | number)[]): any => {
  let current = obj;
  for (const key of path) {
    if (current && typeof current === "object") {
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
};

/**
 * Merge edited object properties with original, preserving nested children
 */
const mergeObjectWithOriginal = (originalObj: any, editedObj: any): any => {
  if (typeof editedObj !== "object" || editedObj === null) return editedObj;
  if (typeof originalObj !== "object" || originalObj === null) return editedObj;

  // Merge: keep all original properties, but override with edited scalar values
  const result = { ...originalObj };
  Object.keys(editedObj).forEach(key => {
    // If edited value is a scalar or primitive, update it
    const editedValue = editedObj[key];
    if (typeof editedValue !== "object" || editedValue === null || Array.isArray(editedValue)) {
      result[key] = editedValue;
    }
    // If it's an object in edited but also exists in original, recursively merge
    else if (typeof originalObj[key] === "object" && !Array.isArray(originalObj[key])) {
      result[key] = mergeObjectWithOriginal(originalObj[key], editedValue);
    } else {
      result[key] = editedValue;
    }
  });
  return result;
};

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
  const selectedNodeId = useGraph(state => state.selectedNode?.id);
  const graphNodes = useGraph(state => state.nodes);
  const [isEditing, setIsEditing] = React.useState(false);
  const setJson = useJson(state => state.setJson);
  const json = useJson(state => state.json);

  // Find the current node data from the updated graph nodes
  const nodeData = React.useMemo(() => {
    if (!selectedNodeId) return null;
    return graphNodes.find(node => node.id === selectedNodeId) || null;
  }, [selectedNodeId, graphNodes]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              <ActionIcon
                size="sm"
                title="Edit node content"
                aria-label="Edit node content"
                onClick={() => setIsEditing(true)}
              >
                <MdEdit />
              </ActionIcon>
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <EditInput
                nodeId={nodeData?.id ?? ""}
                initialValue={normalizeNodeData(nodeData?.text ?? [])}
                onSave={newValue => {
                  const parsed = parseValue(newValue);
                  // Get the original object at this path to preserve nested structure
                  const originalAtPath = getValueAtPath(JSON.parse(json), nodeData?.path ?? []);
                  // Merge edited properties with original, preserving children
                  const merged =
                    typeof parsed === "object" &&
                    parsed !== null &&
                    typeof originalAtPath === "object" &&
                    originalAtPath !== null
                      ? mergeObjectWithOriginal(originalAtPath, parsed)
                      : parsed;
                  const updated = updateJsonByPath(json, nodeData?.path ?? [], merged);
                  setJson(updated);
                  setIsEditing(false);
                }}
                onCancel={() => setIsEditing(false)}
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
