import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Group, Button, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { modify, applyEdits } from "jsonc-parser";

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
  const json = useJson(state => state.getJson());
  const setJson = useJson(state => state.setJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editValue, setEditValue] = React.useState("");
  const [formFields, setFormFields] = React.useState<Record<string, string>>({});

  const coerceStringValue = (v: string) => {
    // try to parse numbers, booleans, null, or JSON values; otherwise return string
    const trimmed = String(v).trim();
    if (trimmed.length === 0) return "";
    if (trimmed === "null") return null;
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;
    // number
    if (!Number.isNaN(Number(trimmed)) && trimmed !== "") return Number(trimmed);
    try {
      return JSON.parse(trimmed);
    } catch (err) {
      return v;
    }
  };

  const handleSave = () => {
    if (!nodeData || typeof nodeData.path === "undefined") {
      setIsEditing(false);
      onClose?.();
      return;
    }

    try {
      // get the latest json from the store
      const originalJson = useJson.getState().getJson();
      const path = nodeData.path ?? [];

      let newValue: any;
      if (nodeData.text.length === 1 && !nodeData.text[0].key) {
        // primitive
        newValue = coerceStringValue(formFields.value ?? editValue ?? "");
      } else {
        // object: build from formFields but preserve nested objects/arrays
        const obj: Record<string, any> = {};
        // parse original to preserve nested structures
        let parsedOriginal: any = {};
        try {
          parsedOriginal = JSON.parse(originalJson);
        } catch (err) {
          parsedOriginal = {};
        }

        // navigate to the node's current value in the parsed JSON
        let parentAtPath: any = parsedOriginal;
        try {
          for (const seg of path) {
            if (parentAtPath == null) break;
            parentAtPath = parentAtPath[seg as any];
          }
        } catch (err) {
          parentAtPath = undefined;
        }

        // For each row in nodeData, if it's an object/array preserve the original child value,
        // otherwise use the edited form field (coerced). This prevents replacing nested objects with a string like "{2 keys}".
        nodeData.text.forEach(row => {
          if (!row.key) return;
          if (row.type === "object" || row.type === "array") {
            // preserve original nested value if available
            if (parentAtPath && Object.prototype.hasOwnProperty.call(parentAtPath, row.key)) {
              obj[row.key] = parentAtPath[row.key];
            } else {
              // fallback: keep the displayed summary value
              obj[row.key] = row.value;
            }
          } else {
            // primitive: take from form fields (may be edited)
            obj[row.key] = coerceStringValue(formFields[row.key] ?? String(row.value ?? ""));
          }
        });

        newValue = obj;
      }

      const edits = modify(originalJson, path, newValue, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      const newJson = applyEdits(originalJson, edits);

      // persist
      setJson(newJson);
      // also update the editor contents so the left panel (Monaco) reflects the change
      try {
        useFile.getState().setContents({ contents: newJson, hasChanges: true, skipUpdate: true });
      } catch (err) {
        // ignore editor sync errors
      }
      setIsEditing(false);
      onClose?.();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to save node edit:", err);
      // keep modal open for now so user can retry
    }
  };

  React.useEffect(() => {
    if (!nodeData) return setEditValue("");
    // For objects/arrays show JSON string, otherwise primitive
    if (nodeData.text.length === 1 && !nodeData.text[0].key) {
      setEditValue(String(nodeData.text[0].value ?? ""));
      setFormFields({ value: String(nodeData.text[0].value ?? "") });
    } else {
      setEditValue(normalizeNodeData(nodeData.text));
      const obj: Record<string, string> = {};
      nodeData.text.forEach(row => {
        if (row.key) obj[row.key] = String(row.value ?? "");
      });
      setFormFields(obj);
    }
  }, [nodeData]);
  

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex align="center" gap="sm">
              {!isEditing ? (
                <>
                  <Button onClick={() => setIsEditing(true)}>Edit</Button>
                  <CloseButton onClick={onClose} />
                </>
              ) : (
                <>
                  <Button color="green" onClick={handleSave}>Save</Button>
                  <Button color="red" variant="outline" onClick={() => { setIsEditing(false); onClose?.(); }}>Cancel</Button>
                </>
              )}
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={editValue}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <div>
                {nodeData && nodeData.text.length === 1 && !nodeData.text[0].key ? (
                  <TextInput value={formFields.value ?? ""} onChange={e => setFormFields({ value: e.currentTarget.value })} />
                ) : (
                  Object.keys(formFields).map(key => (
                    <TextInput
                      key={key}
                      label={key}
                      value={formFields[key]}
                      onChange={e => setFormFields(prev => ({ ...prev, [key]: e.currentTarget.value }))}
                      mb="sm"
                    />
                  ))
                )}
              </div>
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
        {/* actions moved to header */}
      </Stack>
    </Modal>
  );
};
