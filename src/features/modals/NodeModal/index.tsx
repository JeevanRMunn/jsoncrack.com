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
  TextInput,
  Select,
  Alert,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useJson from "../../../store/useJson";
import type { NodeData, NodeRow } from "../../../types/graph";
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

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setSelectedNode = useGraph(state => state.setSelectedNode);
  const updateNodeRows = useJson(state => state.updateNodeRows);
  const [isEditing, setIsEditing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const editableRows = React.useMemo(() => {
    if (!nodeData) return [];

    return nodeData.text
      .filter(row => row.type !== "object" && row.type !== "array" && row.type !== "null")
      .map((row, index) => ({
        ...row,
        inputKey: row.key ?? `__value__${index}`,
      }));
  }, [nodeData]);

  const [formValues, setFormValues] = React.useState<Record<string, string>>({});

  const resetForm = React.useCallback((rows: Array<NodeRow & { inputKey: string }>) => {
    const initialValues: Record<string, string> = {};
    rows.forEach(row => {
      if (typeof row.value === "boolean") {
        initialValues[row.inputKey] = row.value ? "true" : "false";
      } else if (row.value === null || typeof row.value === "undefined") {
        initialValues[row.inputKey] = "";
      } else {
        initialValues[row.inputKey] = `${row.value}`;
      }
    });
    setFormValues(initialValues);
  }, []);

  React.useEffect(() => {
    setIsEditing(false);
    setError(null);
    if (editableRows.length > 0) {
      resetForm(editableRows);
    } else {
      setFormValues({});
    }
  }, [editableRows, resetForm, opened]);

  const convertValue = React.useCallback(
    (row: NodeRow, inputKey: string) => {
      const rawValue = formValues[inputKey] ?? "";

      switch (row.type) {
        case "string":
          return rawValue;
        case "number": {
          const parsed = Number(rawValue);
          if (Number.isNaN(parsed)) {
            throw new Error(`"${row.key ?? "value"}" must be a valid number.`);
          }
          return parsed;
        }
        case "boolean": {
          if (rawValue === "true") return true;
          if (rawValue === "false") return false;
          throw new Error(`"${row.key ?? "value"}" must be "true" or "false".`);
        }
        default:
          return rawValue;
      }
    },
    [formValues]
  );

  const handleClose = React.useCallback(() => {
    setIsEditing(false);
    setError(null);
    setSelectedNode(null);
    onClose?.();
  }, [onClose, setSelectedNode]);

  const handleSave = React.useCallback(() => {
    if (!nodeData) return;

    try {
      const updates = editableRows.map(row => ({
        key: row.key,
        value: convertValue(row, row.inputKey),
      }));

      updateNodeRows(nodeData.path ?? [], updates);
      setIsEditing(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update value.");
    }
  }, [convertValue, editableRows, nodeData, updateNodeRows]);

  const hasEditableFields = editableRows.length > 0;

  return (
    <Modal size="auto" opened={opened} onClose={handleClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs" align="center">
              {!isEditing && (
                <Button
                  size="xs"
                  variant="filled"
                  onClick={() => setIsEditing(true)}
                  disabled={!hasEditableFields}
                >
                  Edit
                </Button>
              )}
              {isEditing && (
                <>
                  <Button size="xs" color="green" variant="filled" onClick={handleSave}>
                    Save
                  </Button>
                  <Button
                    size="xs"
                    color="red"
                    variant="light"
                    onClick={() => {
                      resetForm(editableRows);
                      setIsEditing(false);
                      setError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={handleClose} />
            </Flex>
          </Flex>
          {error && (
            <Alert variant="light" color="red" radius="md">
              {error}
            </Alert>
          )}
          {!isEditing && (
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
          {isEditing && (
            <Stack gap="xs">
              {editableRows.map(row => {
                if (row.type === "boolean") {
                  return (
                    <Select
                      key={row.inputKey}
                      label={row.key ?? "Value"}
                      data={[
                        { value: "true", label: "true" },
                        { value: "false", label: "false" },
                      ]}
                      value={formValues[row.inputKey] ?? ""}
                      onChange={value =>
                        setFormValues(current => ({
                          ...current,
                          [row.inputKey]: value ?? "",
                        }))
                      }
                    />
                  );
                }

                return (
                  <TextInput
                    key={row.inputKey}
                    label={row.key ?? "Value"}
                    type={row.type === "number" ? "number" : "text"}
                    value={formValues[row.inputKey] ?? ""}
                    onChange={event =>
                      setFormValues(current => ({
                        ...current,
                        [row.inputKey]: event.currentTarget.value,
                      }))
                    }
                  />
                );
              })}
              {!hasEditableFields && (
                <Text fz="sm" c="dimmed">
                  This node does not contain editable primitive values.
                </Text>
              )}
            </Stack>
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
