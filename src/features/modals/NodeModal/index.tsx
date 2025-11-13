import React from "react";
import { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Box } from "@mantine/core";
import Editor, { type EditorProps } from "@monaco-editor/react";
import toast from "react-hot-toast";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData, NodeRow } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useConfig from "../../../store/useConfig";

const editorOptions: EditorProps["options"] = {
  formatOnPaste: true,
  formatOnType: false,
  tabSize: 2,
  minimap: { enabled: false },
  stickyScroll: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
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
  const nodeData = useGraph(state => state.selectedNode);
  const updateNodeAtPath = useJson(state => state.updateNodeAtPath);
  const setContents = useFile(state => state.setContents);
  const theme = useConfig(state => (state.darkmodeEnabled ? "vs-dark" : "light"));

  const [isEditMode, setIsEditMode] = useState(false);
  const [editedRows, setEditedRows] = useState<NodeRow[]>([]);
  const [editJson, setEditJson] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (opened && nodeData) {
      setEditedRows(nodeData.text.map(r => ({ ...r })));
      setEditJson(normalizeNodeData(nodeData.text));
      setIsEditMode(false);
    }
  }, [opened, nodeData]);

  const handleEditClick = () => {
    setEditedRows(nodeData?.text.map(r => ({ ...r })) ?? []);
    setIsEditMode(true);
  };

  const handleCancel = () => {
    setEditedRows(nodeData?.text.map(r => ({ ...r })) ?? []);
    setIsEditMode(false);
  };

  const handleChangeJson = (value: string) => setEditJson(value);

  const handleSave = async () => {
    if (!nodeData) return;
    if (jsonError) {
      toast.error("Fix JSON errors before saving");
      return;
    }
    setIsSaving(true);
    try {
      // If the node represents an object (not a primitive), treat editJson as the edited content
      const isPrimitive = editedRows.length === 1 && !editedRows[0].key;
      if (!isPrimitive) {
        // validate JSON
        try {
          JSON.parse(editJson);
        } catch (e) {
          throw new Error("Invalid JSON format");
        }

        // send as a single object row so updateNodeAtPath can parse it
        const updatedJson = updateNodeAtPath(nodeData.path, [
          { key: null, value: editJson, type: "object" as any },
        ]) as any;
        // Also update the main file contents
        setContents({ contents: updatedJson, hasChanges: true, skipUpdate: false });
      } else {
        // Basic validation for numbers
        for (const r of editedRows) {
          if (r.type === "number" && r.value !== null && String(r.value).trim() !== "" && isNaN(Number(String(r.value)))) {
            throw new Error(`Invalid number for key ${r.key ?? "(value)"}`);
          }
        }

        // Call store method to update JSON at path for primitive
        const updatedJson = updateNodeAtPath(nodeData.path, editedRows) as any;
        // Also update the main file contents
        setContents({ contents: updatedJson, hasChanges: true, skipUpdate: false });
      }
      setIsEditMode(false);
      toast.success("Node updated");
      onClose?.();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to update node");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditorChange = (value: string | undefined) => {
    setEditJson(value ?? "");
    try {
      JSON.parse(value ?? "");
      setJsonError(null);
    } catch (e: any) {
      setJsonError(e.message);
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
            <Group gap="xs">
              {isEditMode ? (
                <>
                  <Button size="xs" onClick={handleSave} loading={isSaving}>
                    Save
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button size="xs" onClick={handleEditClick}>
                    Edit
                  </Button>
                  <CloseButton onClick={onClose} />
                </>
              )}
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditMode ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              // When editing, show Monaco Editor for JSON with syntax highlighting
              <Box style={{ height: "350px", width: "600px", border: "1px solid #ccc", marginBottom: "12px" }}>
                <Editor
                  value={editJson}
                  onChange={handleEditorChange}
                  language="json"
                  theme={theme}
                  options={editorOptions}
                />
              </Box>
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
