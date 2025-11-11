import React, { useEffect, useMemo, useState } from "react";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput,} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import type { NodeData } from "../../../types/graph";

const toDisplayJSON = (rows?: NodeData["text"]): string => {
  if (!rows?.length) return "{}";
  if (rows.length === 1 && !rows[0].key) return JSON.stringify(rows[0].value, null, 2);

  const result: Record<string, any> = {};
  for (const row of rows) {
    if (row.key && row.type !== "array" && row.type !== "object") {
      result[row.key] = row.value;
    }
  }
  return JSON.stringify(result, null, 2);
};

const toJSONPath = (path?: NodeData["path"]) => {
  if (!path?.length) return "$";
  return "$[" + path.map(p => (typeof p === "number" ? p : `"${p}"`)).join("][") + "]";
};

const updateValueAtPath = (obj: any, path: NodeData["path"], newValue: any) => {
  if (!path?.length) return newValue;
  const clone = structuredClone(obj);
  let ref = clone;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (ref[key] === undefined) {
      ref[key] = typeof path[i + 1] === "number" ? [] : {};
    }
    ref = ref[key];
  }
  ref[path[path.length - 1]] = newValue;
  return clone;
};

const toEditableForm = (rows?: NodeData["text"]): Record<string, any> => {
  if (!rows?.length) return {};
  if (rows.length === 1 && !rows[0].key) return { value: rows[0].value };
  const obj: Record<string, any> = {};
  rows.forEach(r => {
    if (r.key && r.type !== "array" && r.type !== "object") obj[r.key] = r.value;
  });
  return obj;
};

export const NodeModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const node = useGraph(s => s.selectedNode);
  const fileText = useFile(s => s.contents);
  const setFile = useFile(s => s.setContents);

  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [snapshot, setSnapshot] = useState<Record<string, any>>({});

  
  useEffect(() => {
    if (opened && node) {
      const editable = toEditableForm(node.text);
      setFormData(editable);
      setSnapshot(editable);
      setEditMode(false);
    }
  }, [opened, node]);

  const handleInput = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const cancelEdit = () => {
    setFormData(snapshot);
    setEditMode(false);
  };

  const saveChanges = () => {
    if (!node?.path) {
      toast.error("Cannot modify root node");
      return;
    }

    try {
      const json = JSON.parse(fileText);

      
      let newValue: any =
        Object.keys(formData).length === 1 && "value" in formData
          ? formData.value
          : formData;

      const firstRow = node.text[0];
      if (firstRow?.type === "number") {
        const n = Number(newValue);
        if (!isNaN(n)) newValue = n;
      } else if (firstRow?.type === "boolean") {
        if (typeof newValue === "string") {
          const b = newValue.toLowerCase();
          newValue = b === "true" ? true : b === "false" ? false : newValue;
        }
      } else if (firstRow?.type === "null" && newValue === "null") {
        newValue = null;
      }

      const updated = updateValueAtPath(json, node.path, newValue);
      setFile({ contents: JSON.stringify(updated, null, 2), hasChanges: true });
      setSnapshot(formData);
      setEditMode(false);
      toast.success("Changes saved!");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save changes");
    }
  };

  const renderForm = () => {
    if (!node?.text) return null;
    const rows = node.text.filter(r => r.type !== "array" && r.type !== "object");

    
    if (rows.length === 1 && !rows[0].key) {
      const r = rows[0];
      return (
        <TextInput
          label="Value"
          value={formData.value ?? ""}
          onChange={e => handleInput("value", e.target.value)}
          placeholder={`Enter ${r.type}`}
        />
      );
    }

    
    return rows.map((r, i) => (
      <TextInput
        key={i}
        label={r.key || "Value"}
        value={formData[r.key!] ?? ""}
        onChange={e => handleInput(r.key!, e.target.value)}
        placeholder={`Enter ${r.type}`}
      />
    ));
  };

  const displayJSON = useMemo(
    () => toDisplayJSON(node?.text),
    [node?.text, editMode]
  );
  const jsonPath = useMemo(() => toJSONPath(node?.path), [node?.path]);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="auto"
      centered
      withCloseButton={false}
    >
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            Content
          </Text>
          <Group>
            {!editMode ? (
              <Button size="xs" onClick={() => setEditMode(true)}>
                Edit
              </Button>
            ) : (
              <>
                <Button size="xs" variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
                <Button size="xs" onClick={saveChanges}>
                  Save
                </Button>
              </>
            )}
            <CloseButton onClick={onClose} />
          </Group>
        </Flex>

        
        {editMode ? (
          <Stack gap="sm">{renderForm()}</Stack>
        ) : (
          <ScrollArea.Autosize mah={250} maw={600}>
            <CodeHighlight
              code={displayJSON}
              language="json"
              withCopyButton
              miw={350}
              maw={600}
            />
          </ScrollArea.Autosize>
        )}

        
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={600}>
          <CodeHighlight
            code={jsonPath}
            language="json"
            withCopyButton
            copyLabel="Copy path"
            copiedLabel="Copied!"
            miw={350}
            mah={250}
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
