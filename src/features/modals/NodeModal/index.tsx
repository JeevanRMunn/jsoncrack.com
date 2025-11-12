import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  Group,
  TextInput,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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

// Convert string values back to their original types based on original type
const parseValueByType = (value: any, originalType?: string) => {
  if (value === null || value === undefined) return value;

  switch (originalType) {
    case "number":
      const num = Number(value);
      return isNaN(num) ? value : num;
    case "boolean":
      if (typeof value === "string") {
        return value.toLowerCase() === "true";
      }
      return Boolean(value);
    case "null":
      return null;
    default:
      return value;
  }
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const graphSelectedNode = useGraph(state => state.selectedNode);
  const updateNodeByPath = useJson(state => state.updateNodeByPath);
  const json = useJson(state => state.json); // Subscribe to JSON changes to trigger re-renders
  const [nodeData, setNodeData] = React.useState<typeof graphSelectedNode>(null);
  const [editedValues, setEditedValues] = React.useState<Record<string, any>>({});
  const [isEditMode, setIsEditMode] = React.useState(false);

  // Update nodeData when graphSelectedNode or JSON changes
  React.useEffect(() => {
    setNodeData(graphSelectedNode);
  }, [graphSelectedNode, json]); // Re-fetch nodeData when JSON or selected node changes

  // Initialize edited values when modal opens or nodeData changes
  React.useEffect(() => {
    if (nodeData?.text) {
      const initialized: Record<string, any> = {};
      nodeData.text.forEach(row => {
        if (row.key && row.type !== "array" && row.type !== "object") {
          initialized[row.key] = row.value;
        }
      });
      setEditedValues(initialized);
    }
  }, [nodeData?.id, nodeData?.text]); // Only reinit when node ID changes

  const handleInputChange = (key: string, value: any) => {
    setEditedValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSaveChanges = () => {
    if (!nodeData?.path) return;

    const json = JSON.parse(useJson.getState().getJson());
    let current = json;

    // Navigate to the node
    for (let i = 0; i < nodeData.path.length; i++) {
      current = current[nodeData.path[i]];
    }

    // Update with edited values, converting types back to original
    const updated = { ...current };
    Object.entries(editedValues).forEach(([key, value]) => {
      // Find original type from nodeData
      const originalRow = nodeData.text.find(row => row.key === key);
      const originalType = originalRow?.type;

      // Convert value back to original type
      updated[key] = parseValueByType(value, originalType);
    });

    updateNodeByPath(nodeData.path, updated);
    setIsEditMode(false);
  };

  const handleCancel = () => {
    // Reinitialize values to original
    if (nodeData?.text) {
      const initialized: Record<string, any> = {};
      nodeData.text.forEach(row => {
        if (row.key && row.type !== "array" && row.type !== "object") {
          initialized[row.key] = row.value;
        }
      });
      setEditedValues(initialized);
    }
    setIsEditMode(false);
  };

  // const allData = useJson(state => state.getJson());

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
          <Group gap="xs">
            {isEditMode ? (
              <>
                <Button onClick={handleSaveChanges} size="xs" variant="filled" color="green">
                  Save
                </Button>
                <Button onClick={handleCancel} size="xs" variant="light" color="red">
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button onClick={() => setIsEditMode(true)} size="xs" variant="filled">
                  Edit
                </Button>
              </>
            )}
          </Group>

          {/* Editable fields - only show in edit mode */}
          {isEditMode && (
            <Stack gap="xs">
              {nodeData?.text.map(row => {
                if (row.type !== "array" && row.type !== "object" && row.key) {
                  return (
                    <div key={row.key}>
                      <Text fz="xs" c="dimmed">
                        {row.key} ({row.type})
                      </Text>
                      <TextInput
                        size="xs"
                        value={String(editedValues[row.key] ?? "")}
                        onChange={e => handleInputChange(row.key ?? "", e.currentTarget.value)}
                        placeholder={String(row.value)}
                      />
                    </div>
                  );
                }
                return null;
              })}
            </Stack>
          )}

          <ScrollArea.Autosize mah={250} maw={600}>
            <CodeHighlight
              code={normalizeNodeData(nodeData?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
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
