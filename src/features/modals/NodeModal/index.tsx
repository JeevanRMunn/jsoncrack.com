import React, { useEffect, useMemo, useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  TextInput,
  NumberInput,
  Checkbox,
  Group,
  ActionIcon,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { FiEdit } from "react-icons/fi";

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
  const setJson = useJson(state => state.setJson);
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);

  const [isEditing, setIsEditing] = useState(false);

  // form values map: fieldKey -> string|number|boolean|null
  const [formValues, setFormValues] = useState<Record<string, any>>({});

  // build editable fields from nodeData.text
  const editableFields = useMemo(() => {
    const rows = nodeData?.text ?? [];
    return rows.filter(r => r.type !== "array" && r.type !== "object");
  }, [nodeData]);

  // initialize/reset form when selected node changes
  useEffect(() => {
    setIsEditing(false);
    const initial: Record<string, any> = {};
    (nodeData?.text ?? []).forEach(row => {
      if (row.type !== "array" && row.type !== "object") {
        const key = row.key ?? "__value";
        initial[key] = row.value;
      }
    });
    setFormValues(initial);
  }, [nodeData]);

  const handleFieldChange = (key: string, value: any) => {
    setFormValues(prev => ({ ...prev, [key]: value }));
  };

  // helper to apply edits into the JSON at path, merging primitives only
  const applyEditsToJson = (rawJson: string, path: NodeData["path"] | undefined, edits: Record<string, any>) => {
    let data: any;
    try {
      data = JSON.parse(rawJson);
    } catch (e) {
      // if parsing fails, do nothing
      return rawJson;
    }

    const segs = path ?? [];

    if (segs.length === 0) {
      // editing root
      if (edits.__value !== undefined) {
        // root is single primitive
        return JSON.stringify(edits.__value, null, 2);
      }
      if (typeof data !== "object" || data === null) {
        // root is primitive, but edits are object - replace root with merged object
        const newRoot: any = {};
        Object.keys(edits).forEach(k => {
          if (k !== "__value") newRoot[k] = edits[k];
        });
        return JSON.stringify(newRoot, null, 2);
      }
      // merge primitive fields into root object
      const target = Array.isArray(data) ? data : { ...data };
      Object.keys(edits).forEach(k => {
        if (k === "__value") return;
        target[k] = edits[k];
      });
      return JSON.stringify(target, null, 2);
    }

    // traverse to parent of target, coercing numeric path segments to numbers for arrays
    let curr: any = data;
    for (let i = 0; i < segs.length - 1; i++) {
      const s = segs[i] as any;
      const key = Array.isArray(curr) && typeof s !== "number" && /^\\d+$/.test(String(s)) ? Number(s) : s;
      curr = curr[key];
      if (curr === undefined || curr === null) {
        // path broken; abort
        return rawJson;
      }
    }

    const lastSeg = segs[segs.length - 1] as any;
    const last = Array.isArray(curr) && typeof lastSeg !== "number" && /^\\d+$/.test(String(lastSeg)) ? Number(lastSeg) : lastSeg;

    if (edits.__value !== undefined) {
      // set primitive value at location
      curr[last] = edits.__value;
      return JSON.stringify(data, null, 2);
    }

    // ensure target exists and is an object
    if (curr[last] === undefined || curr[last] === null || typeof curr[last] !== "object") {
      // if target is primitive, replace with object containing edits
      curr[last] = {};
    }

    // merge edited primitive fields only
    Object.keys(edits).forEach(k => {
      if (k === "__value") return;
      curr[last][k] = edits[k];
    });

    return JSON.stringify(data, null, 2);
  };

  const handleSave = () => {
    if (!nodeData) return;

    // prepare edits, preserving types based on original editableFields
    const edits: Record<string, any> = {};
    editableFields.forEach(row => {
      const key = row.key ?? "__value";
      const rawVal = formValues[key];
      if (row.type === "number") {
        edits[key] = rawVal === "" || rawVal === null || rawVal === undefined ? null : Number(rawVal);
      } else if (row.type === "boolean") {
        edits[key] = Boolean(rawVal);
      } else if (row.type === "null") {
        edits[key] = null;
      } else {
        // string or other
        edits[key] = rawVal;
      }
    });

    const updated = applyEditsToJson(getJson(), nodeData.path, edits);

    // Update the left editor contents (the source of truth for the Monaco editor)
    try {
      setContents({ contents: updated, hasChanges: true, skipUpdate: true });
    } catch (e) {
      useFile.setState({ contents: updated, hasChanges: true });
    }

    // Ensure parsed JSON store / graph are updated immediately
    setJson(updated);
    setIsEditing(false);
  };

  const handleCancel = () => {
    // discard changes and rebuild from nodeData
    const initial: Record<string, any> = {};
    (nodeData?.text ?? []).forEach(row => {
      if (row.type !== "array" && row.type !== "object") {
        const key = row.key ?? "__value";
        initial[key] = row.value;
      }
    });
    setFormValues(initial);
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
            <Group>
              {!isEditing ? (
                <>
                  <ActionIcon onClick={() => setIsEditing(true)} aria-label="Edit">
                    <FiEdit />
                  </ActionIcon>
                  <CloseButton
                    onClick={() => {
                      setIsEditing(false);
                      onClose?.();
                    }}
                  />
                </>
              ) : (
                <>
                  <Button color="green" size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button color="red" size="xs" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
            </Group>
          </Flex>

          {isEditing ? (
            <ScrollArea.Autosize mah={250} maw={600}>
              <Stack gap="xs" style={{ minWidth: 350, maxWidth: 600 }}>
                {editableFields.length === 0 ? (
                  <Text fz="sm">No editable primitive fields.</Text>
                ) : (
                  editableFields.map((row, idx) => {
                    const key = row.key ?? "__value";
                    const label = row.key ?? "Value";
                    if (row.type === "boolean") {
                      return (
                        <Checkbox
                          key={key + idx}
                          label={label}
                          checked={Boolean(formValues[key])}
                          onChange={e => handleFieldChange(key, e.currentTarget.checked)}
                        />
                      );
                    }

                    if (row.type === "number") {
                      return (
                        <NumberInput
                          key={key + idx}
                          label={label}
                          value={formValues[key] ?? undefined}
                          onChange={v => handleFieldChange(key, v)}
                        />
                      );
                    }

                    // string or null or other primitives
                    return (
                      <TextInput
                        key={key + idx}
                        label={label}
                        value={formValues[key] ?? ""}
                        onChange={e => handleFieldChange(key, e.target.value)}
                      />
                    );
                  })
                )}
              </Stack>
            </ScrollArea.Autosize>
          ) : (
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
