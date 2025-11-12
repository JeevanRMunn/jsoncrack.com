import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Group, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedValue, setEditedValue] = React.useState("");
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);

  React.useEffect(() => {
    if (!nodeData || !nodeData.text) {
      setEditedValue("");
      return;
    }

    const rows = nodeData.text;
    // single primitive value node
    if (rows.length === 1 && !rows[0].key) {
      setEditedValue(JSON.stringify(rows[0].value));
      return;
    }

    // build an object of primitive fields (preserve structure)
    const obj: Record<string, unknown> = {};
    rows.forEach(row => {
      if (row.type !== "array" && row.type !== "object") {
        if (row.key) obj[row.key] = row.value;
      }
    });
    setEditedValue(JSON.stringify(obj, null, 2));
  }, [nodeData]);

  const handleSave = () => {
    try {
      // Debug: log entry and current values
      console.log("NodeModal: handleSave called", { path: nodeData?.path, editedValue });

      const currentContents = useFile.getState().getContents();
      console.log("NodeModal: currentContents (snippet)", currentContents?.slice?.(0, 500));

      const CurrentJSON = JSON.parse(currentContents);
      const path = nodeData?.path || [];

      // Validate editedValue is valid JSON before applying
      let parsedEdited: unknown;
      try {
        parsedEdited = JSON.parse(editedValue);
      } catch (e) {
        console.error("NodeModal: editedValue is not valid JSON", editedValue, e);
        // Stop here to avoid corrupting the document
        return;
      }

      // Handle root node case
      if (path.length === 0) {
        const newContents = JSON.stringify(parsedEdited, null, 2);
        setContents({ contents: newContents, hasChanges: true });
        // Immediately update graph with new JSON
        useJson.getState().setJson(newContents);
        console.log("NodeModal: root replaced, newContents (snippet)", newContents?.slice?.(0, 500));
        setIsEditing(false);
        setEditedValue("");
        return;
      }

      let target: any = CurrentJSON;
      for (let i = 0; i < path.length - 1; i++) {
        if (target == null) break;
        target = target[path[i]];
      }
      const lastKey = path[path.length - 1];
      const originalNode = target ? target[lastKey] : undefined;

      // If the original node is an object, only update primitive fields
      if (typeof originalNode === "object" && originalNode !== null && !Array.isArray(originalNode)) {
        if (typeof parsedEdited === "object" && parsedEdited !== null && !Array.isArray(parsedEdited)) {
          for (const key of Object.keys(parsedEdited as Record<string, unknown>)) {
            originalNode[key] = (parsedEdited as Record<string, unknown>)[key];
          }
        } else {
          // If user provided a non-object, replace
          target[lastKey] = parsedEdited;
        }
      } else {
        // For primitive values or arrays, direct replacement
        if (target) target[lastKey] = parsedEdited;
      }

      const newContents = JSON.stringify(CurrentJSON, null, 2);
      setContents({ contents: newContents, hasChanges: true });
      // Immediately update graph with new JSON
      useJson.getState().setJson(newContents);
      console.log("NodeModal: updated, newContents (snippet)", newContents?.slice?.(0, 500));

      // Attempt to find the updated node in the rebuilt graph and update selectedNode
      try {
        const path = nodeData?.path || [];
        const graphState = useGraph.getState();
        const match = graphState.nodes.find(n => JSON.stringify(n.path) === JSON.stringify(path));
        if (match) {
          useGraph.getState().setSelectedNode(match);

          // Prefill editedValue with the updated node's primitive fields or single value
          const rows = match.text ?? [];
          if (rows.length === 1 && !rows[0].key) {
            setEditedValue(JSON.stringify(rows[0].value));
          } else {
            const obj: Record<string, unknown> = {};
            rows.forEach(row => {
              if (row.type !== "array" && row.type !== "object") {
                if (row.key) obj[row.key] = row.value;
              }
            });
            setEditedValue(JSON.stringify(obj, null, 2));
          }
        }
      } catch (e) {
        console.warn("NodeModal: failed to find/update selected node", e);
      }

      setIsEditing(false);
    } catch (error) {
      console.error("Error saving node data:", error);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditedValue("");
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
        {isEditing && (
          <textarea
            value={editedValue}
            onChange={e => setEditedValue(e.target.value)}
            placeholder='Enter JSON value (e.g. {"a":1} or "text" or 123)'
            rows={6}
            style={{ width: "100%", padding: "8px", border: "1px solid #ccc", borderRadius: "4px", fontFamily: "monospace" }}
          />
        )}
        <Flex justify="flex-end" gap="sm" style={{ marginTop: "12px" }}>
          {!isEditing ? (
            <Button size="sm" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          ) : (
            <>
              <Button size="sm" variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button size="sm" color="green" onClick={handleSave}>
                Save
              </Button>
            </>
          )}
        </Flex>
      </Stack>
    </Modal>
  );
};
