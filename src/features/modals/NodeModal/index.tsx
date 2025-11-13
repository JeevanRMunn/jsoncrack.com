import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";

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

// clone the JSON file and update the value at the specified path
const updateJsonAtPath = (root: any, path: NodeData["path"] | undefined, value: any) => {
  if (!path || path.length === 0) return value;

  const cloned = root && (typeof root === "object" || Array.isArray(root)) ? JSON.parse(JSON.stringify(root)) : {};

  let cursor: any = cloned;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (cursor[key] === undefined || cursor[key] === null) {
      const next = path[i + 1];
      cursor[key] = typeof next === "number" ? [] : {};
    }
    cursor = cursor[key];
  }

  // set final val at the last key
  const lastKey = path[path.length - 1];
  cursor[lastKey] = value;

  return cloned;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  // get selected node data from graph store
  const nodeData = useGraph(state => state.selectedNode);

  // full JSON file contents and setter
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  // UI state
  const [isEditing, setIsEditing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // store field values for editing
  const [fieldVals, setFieldVals] = React.useState<Record<string, string>>({});
  // store primitive value for single value nodes
  const [singleVal, setSingleVal] = React.useState("");
  // tracks whether the current node is an object node(true) or a primitive value node(false)
  const [multipleVals, setMultipleVals] = React.useState(false);

// detects the node type and initializes field values when data changes
React.useEffect(() => {
  if (nodeData?.text && nodeData.text.length > 0) {
    const rows = nodeData.text;

    // single primitive value node
    if (rows.length === 1 && !rows[0].key) {
      setMultipleVals(false);
      setSingleVal(String(rows[0].value ?? ""));
      setFieldVals({});
    } else {
      // multiple key obj node
      setMultipleVals(true);
      const initial: Record<string, string> = {};
      rows.forEach(row => {
        if (row.type !== "array" && row.type !== "object" && row.key) {
          initial[row.key] = String(row.value ?? "");
        }
      });
      setFieldVals(initial);
      setSingleVal("");
    }
    setError(null);
  } else {
    // reset everything
    setMultipleVals(false);
    setSingleVal("");
    setFieldVals({});
    setError(null);
  }

  setIsEditing(false);
}, [nodeData, opened]);


  // Toggle between view and edit modes
  const handleToggleEditing = () => {
    setIsEditing(prev => !prev);
    setError(null);
  };

  // Save changes to the JSON file
  const handleSave = () => {
    if (!nodeData) return;

    const newSubVal = multipleVals ? { ...fieldVals } : singleVal;

    try {
      const currRoot =
        contents && contents.trim().length > 0 ? JSON.parse(contents) : {};

      const updated = updateJsonAtPath(currRoot, nodeData.path, newSubVal);
      const newContents = JSON.stringify(updated, null, 2);

      // update the file contents in the store
      setContents({ contents: newContents });

      setIsEditing(false);
      setError(null);
    } catch (e) {
      console.error(e);
      setError("Failed to update the JSON file.");
    }
  };

  // Close the modal and reset state
  const handleClose = () => {
    setIsEditing(false);
    setError(null);
    onClose?.();
  };

  // Cancel edits and revert to original node data
  const handleCancel = () => {
    if (nodeData?.text && nodeData.text.length > 0) {
      const rows = nodeData.text;
      if (rows.length === 1 && !rows[0].key) {
        setSingleVal(String(rows[0].value ?? ""));
      } else {
        const initial: Record<string, string> = {};
        rows.forEach(row => {
          if (row.type !== "array" && row.type !== "object" && row.key) {
            initial[row.key] = String(row.value ?? "");
          }
        });
        setFieldVals(initial);
      }
    }
    setIsEditing(false);
    setError(null);
  };

  return (
    <Modal size="auto" opened={opened} onClose={handleClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex align="center" gap="xs">
              <Button size="xs" variant={isEditing ? "filled" : "light"} onClick={handleToggleEditing}>
                {isEditing ? "View" : "Edit"}
              </Button>
            <CloseButton onClick={handleClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              multipleVals ? (
                // one input per key (e.g. "name", "color")
                <Stack gap="xs">
                  {Object.entries(fieldVals).map(([key, value]) => (
                    <TextInput
                      key={key}
                      label={key}
                      value={value}
                      onChange={e =>
                        setFieldVals(prev => ({ ...prev, [key]: e.currentTarget.value }))
                      }
                    />
                  ))}
                </Stack>
              ) : (
                // single value node
                <TextInput
                  label="Value"
                  value={singleVal}
                  onChange={e => setSingleVal(e.currentTarget.value)}
                />
              )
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
          {error && (
            <Text c="red" fz="xs">
              {error}
            </Text>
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
        {isEditing && (
          <Flex justify="flex-end" gap="xs" pt="xs">
            <Button size="xs" variant="default" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" onClick={handleSave}>
              Save changes
            </Button>
          </Flex>
        )}
      </Stack>
    </Modal>
  );
};
