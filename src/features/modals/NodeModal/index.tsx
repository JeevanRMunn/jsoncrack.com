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
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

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

// build editable object from node rows (only primitive rows)
const buildEditableObject = (nodeRows: NodeData["text"]) => {
  const obj: Record<string, any> = {};
  if (!nodeRows || nodeRows.length === 0) return obj;

  // if single primitive without key, return a special object with __value
  if (nodeRows.length === 1 && !nodeRows[0].key) {
    return { __value: nodeRows[0].value, __type: nodeRows[0].type };
  }

  nodeRows.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = { value: row.value, type: row.type };
    }
  });

  return obj;
};

const castByType = (value: string, type: NodeData["text"][number]["type"]) => {
  // try to keep types consistent with original node type
  if (type === "number") {
    const n = Number(value);
    return Number.isNaN(n) ? value : n;
  }
  if (type === "boolean") {
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
  }
  if (type === "null") return null;
  return value;
};

const setAtPath = (
  target: any,
  path: NodeData["path"] | undefined,
  keyValues: Record<string, any>
) => {
  if (!path) return target;
  // special-case root path (empty array) => operate on target directly
  if (Array.isArray(path) && path.length === 0) {
    // replace root with primitive
    if ("__value" in keyValues) {
      return keyValues.__value;
    }

    // merge keys into root object
    if (typeof target === "object" && target !== null) {
      Object.keys(keyValues).forEach(k => {
        target[k] = keyValues[k];
      });
    }
    return target;
  }
  // navigate to target node in object
  let cur = target;
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i] as any;
    if (typeof seg === "number") {
      cur = cur[seg];
    } else {
      cur = cur[seg];
    }
  }
  const last = path[path.length - 1] as any;

  // if special __value case, replace the value at path
  if ("__value" in keyValues) {
    cur[last] = keyValues.__value;
    return target;
  }

  // else assign each key under the object at path[last]
  const dest = cur[last];
  if (typeof dest === "object" && dest !== null) {
    Object.keys(keyValues).forEach(k => {
      dest[k] = keyValues[k];
    });
  }
  return target;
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

  const [isEditing, setIsEditing] = React.useState(false);
  const [formValues, setFormValues] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    // reset form when node changes or modal closes
    if (!nodeData) {
      setFormValues({});
      setIsEditing(false);
      return;
    }
    const editable = buildEditableObject(nodeData.text);
    // flatten structure for inputs: if __value keep, else map key->value
    if ((editable as any).__value !== undefined) {
      setFormValues({ __value: (editable as any).__value, __type: (editable as any).__type });
    } else {
      const flat: Record<string, any> = {};
      Object.keys(editable).forEach(k => (flat[k] = (editable as any)[k].value));
      setFormValues(flat);
    }
    setIsEditing(false);
  }, [nodeData, opened]);

  const handleSave = () => {
    if (!nodeData) return;
    try {
      const raw = useJson.getState().json;
      const parsed = JSON.parse(raw);

      const editable = buildEditableObject(nodeData.text);

      if ((editable as any).__value !== undefined) {
        // single value node
        const val = formValues.__value;
        const casted = castByType(String(val), (editable as any).__type);
        setAtPath(parsed, nodeData.path, { __value: casted });
      } else {
        // object with keys
        const keyValues: Record<string, any> = {};
        nodeData.text.forEach(row => {
          if (row.key && row.type !== "array" && row.type !== "object") {
            const rawVal = formValues[row.key];
            keyValues[row.key] = castByType(String(rawVal ?? ""), row.type);
          }
        });

        setAtPath(parsed, nodeData.path, keyValues);
      }

      const newJsonStr = JSON.stringify(parsed, null, 2);
      // update left editor contents as well as the central json state
      useFile.getState().setContents({ contents: newJsonStr, hasChanges: false });
      setJson(newJsonStr);
      // exit edit mode
      setIsEditing(false);
      onClose?.();
    } catch (e) {
      // if parse fails, do nothing (could show toast in future)
      // keep in edit mode
      console.error("Failed to save node edits", e);
    }
  };

  const handleCancel = () => {
    // reset form values to original
    if (!nodeData) return setIsEditing(false);
    const editable = buildEditableObject(nodeData.text);
    if ((editable as any).__value !== undefined) {
      setFormValues({ __value: (editable as any).__value, __type: (editable as any).__type });
    } else {
      const flat: Record<string, any> = {};
      Object.keys(editable).forEach(k => (flat[k] = (editable as any)[k].value));
      setFormValues(flat);
    }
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
                <Button onClick={() => setIsEditing(true)} size="xs">
                  Edit
                </Button>
              ) : (
                <>
                  <Button color="green" onClick={handleSave} size="xs">
                    Save
                  </Button>
                  <Button color="red" variant="outline" onClick={handleCancel} size="xs">
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Stack>
                {/* if single value without key */}
                {formValues && formValues.__value !== undefined ? (
                  <TextInput
                    value={String(formValues.__value ?? "")}
                    onChange={e => setFormValues(prev => ({ ...prev, __value: e.target.value }))}
                    label="value"
                  />
                ) : (
                  // multiple key-value inputs
                  nodeData?.text.map(row =>
                    row.key && row.type !== "array" && row.type !== "object" ? (
                      <TextInput
                        key={row.key}
                        label={row.key}
                        value={String(formValues?.[row.key] ?? "")}
                        onChange={e =>
                          setFormValues(prev => ({ ...prev, [row.key as string]: e.target.value }))
                        }
                      />
                    ) : null
                  )
                )}
              </Stack>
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
