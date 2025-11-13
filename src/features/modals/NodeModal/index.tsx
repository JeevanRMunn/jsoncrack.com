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
  Textarea,
  TextInput,
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import { contentToJson, jsonToContent } from "../../../lib/utils/jsonAdapter";
import toast from "react-hot-toast";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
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

  // file/store helpers
  const getContents = useFile(state => state.getContents);
  const getFormat = useFile(state => state.getFormat);
  const setContents = useFile(state => state.setContents);

  const [editing, setEditing] = React.useState(false);
  // map of key -> raw string value in inputs
  const [editValues, setEditValues] = React.useState<Record<string, string>>({});

  // --- NEW: helper to initialize / reset edit values from nodeData ---
  const resetEditValues = React.useCallback(() => {
    const map: Record<string, string> = {};
    if (nodeData?.text) {
      nodeData.text.forEach(row => {
        const mapKey = row.key ?? "__value";
        map[mapKey] =
          typeof row.value === "object" ? JSON.stringify(row.value, null, 2) : String(row.value ?? "");
      });
    }
    setEditValues(map);
  }, [nodeData]);

  React.useEffect(() => {
    if (opened) {
      setEditing(false);
      resetEditValues();
    }
  }, [opened, nodeData, resetEditValues]);

  const parseUserValue = (raw: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return "";
    // Try JSON parse first (handles objects/arrays/strings with quotes, numbers, booleans)
    try {
      return JSON.parse(trimmed);
    } catch {
      // fallback heuristics
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
      if (trimmed === "true") return true;
      if (trimmed === "false") return false;
      if (trimmed === "null") return null;
      // treat as string
      return trimmed;
    }
  };

  const setAtPath = (obj: any, path: (string | number)[], value: any) => {
    if (!path || path.length === 0) {
      // replace whole document
      return value;
    }
    let cur = obj;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      if (typeof key === "number") {
        if (!Array.isArray(cur[key])) cur[key] = cur[key] ?? [];
      } else {
        if (typeof cur[key] !== "object" || cur[key] === null) cur[key] = {};
      }
      cur = cur[key];
      if (cur === undefined || cur === null) return null;
    }
    const last = path[path.length - 1];
    cur[last as any] = value;
    return obj;
  };

  const onSave = async () => {
    try {
      const format = getFormat();
      const current = getContents();
      // parse existing content into JS object
      const jsonObj = await contentToJson(current, format);

      // If single-value node (key null) and only one row, update the node path value itself
      if (nodeData && nodeData.text.length === 1 && nodeData.text[0].key === null) {
        const raw = editValues["__value"] ?? String(nodeData.text[0].value ?? "");
        const newVal = parseUserValue(raw);
        const updated = setAtPath(jsonObj, nodeData.path ?? [], newVal);
        if (updated == null) {
          toast.error("Unable to apply change");
          return;
        }
        // prepare strings for store and graph
        const jsonString = JSON.stringify(updated, null, 2);
        const serialized = await jsonToContent(jsonString, format);

        // persist into store
        await setContents({ contents: serialized, hasChanges: true });

        // Immediately update graph and selected node so modal reflects changes
        try {
          useGraph.getState().setGraph(jsonString);
          const nodes = useGraph.getState().nodes;
          const matching = nodes.find(n => JSON.stringify(n.path ?? []) === JSON.stringify(nodeData?.path ?? []));
          if (matching) {
            useGraph.getState().setSelectedNode(matching);
            // sync modal edit values to fresh node
            resetEditValues();
          }
        } catch (err) {
          console.error("Graph update after save failed", err);
        }

        setEditing(false);
        toast.success("Saved");
        return;
      }

      // Otherwise, for each editable key in this node, set at node.path + key
      const basePath = nodeData?.path ?? [];
      let modified = false;
      Object.entries(editValues).forEach(([k, raw]) => {
        if (k === "__value") return;
        // find corresponding node text row to ensure it's an editable scalar
        const row = nodeData?.text.find(r => r.key === k && r.type !== "object" && r.type !== "array");
        if (!row) return;
        const newVal = parseUserValue(raw);
        const fullPath = basePath.concat(k as string);
        const result = setAtPath(jsonObj, fullPath, newVal);
        if (result != null) modified = true;
      });

      if (!modified) {
        toast.error("No editable values found to save");
        return;
      }

      const jsonString = JSON.stringify(jsonObj, null, 2);
      const serialized = await jsonToContent(jsonString, format);
      await setContents({ contents: serialized, hasChanges: true });

      // Rebuild graph and refresh selected node so visualization updates immediately
      try {
        useGraph.getState().setGraph(jsonString);
        const nodes = useGraph.getState().nodes;
        const matching = nodes.find(n => JSON.stringify(n.path ?? []) === JSON.stringify(nodeData?.path ?? []));
        if (matching) {
          useGraph.getState().setSelectedNode(matching);
          resetEditValues();
        }
      } catch (err) {
        console.error("Graph update after save failed", err);
      }

      setEditing(false);
      toast.success("Saved");
    } catch (error) {
      console.error(error);
      toast.error("Failed to save changes");
    }
  };

  const renderEditableRows = () => {
    if (!nodeData?.text) return null;

    // Gather rows that are editable (non-object/non-array)
    const editableRows = nodeData.text.filter(r => r.type !== "object" && r.type !== "array");

    if (editableRows.length === 0) {
      return <Text size="sm">No editable values in this node.</Text>;
    }

    return editableRows.map((row, idx) => {
      const mapKey = row.key ?? "__value";
      const valueStr = editValues[mapKey] ?? "";

      // Choose TextInput for short single-line, Textarea for multi-line / JSON objects
      const useTextarea = valueStr.includes("\n") || (typeof row.value === "object");
      return (
        <div key={`${mapKey}-${idx}`} style={{ marginBottom: 8 }}>
          {row.key !== null ? (
            <Text size="xs" mb={6} fw={600}>
              {row.key}
            </Text>
          ) : null}
          {useTextarea ? (
            <Textarea
              value={valueStr}
              onChange={e => setEditValues(s => ({ ...s, [mapKey]: e.currentTarget.value }))}
              minRows={3}
              autosize
              styles={{ input: { fontFamily: "monospace", fontSize: 13 } }}
            />
          ) : (
            <TextInput
              value={valueStr}
              onChange={e => setEditValues(s => ({ ...s, [mapKey]: e.currentTarget.value }))}
              styles={{ input: { fontFamily: "monospace", fontSize: 13 } }}
            />
          )}
        </div>
      );
    });
  };

  return (
    <Modal
      size="auto"
      opened={opened}
      onClose={() => {
        setEditing(false);
        onClose?.();
      }}
      centered
      withCloseButton={false}
    >
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="8px" align="center">
              {!editing ? (
                <>
                  <Button
                    size="xs"
                    onClick={() => {
                      resetEditValues();
                      setEditing(true);
                    }}
                  >
                    Edit
                  </Button>
                  <CloseButton
                    onClick={() => {
                      setEditing(false);
                      onClose?.();
                    }}
                  />
                </>
              ) : (
                <>
                  <Button size="xs" onClick={onSave}>
                    Save
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={() => {
                      // revert changes and exit editing mode but keep modal open
                      resetEditValues();
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <CloseButton
                    onClick={() => {
                      setEditing(false);
                      onClose?.();
                    }}
                  />
                </>
              )}
            </Flex>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {editing ? (
              <div style={{ minWidth: 350, maxWidth: 600 }}>{renderEditableRows()}</div>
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
