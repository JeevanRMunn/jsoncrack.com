import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack,Text,ScrollArea, Flex, CloseButton, Button, TextInput} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  const updateAt = useJson(state => state.updateAt);

  const [editMode, setEditMode] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (nodeData?.text) {
      const initialValues: Record<string, string> = {};
      nodeData.text.forEach(row => {
        if (row.key && row.type !== "array" && row.type !== "object") {
          initialValues[row.key] = String(row.value ?? "");
        }
      });
      setEditedValues(initialValues);
    }
  }, [nodeData]);

  const handleSave = () => {
    if (!nodeData?.path) return;
    Object.entries(editedValues).forEach(([key, rawValue]) => {
      let parsedValue: any;
      parsedValue = rawValue;
      const fullPath = [...nodeData.path!, key];
      updateAt(fullPath, parsedValue);
    });
    setEditMode(false);
    onClose();
  };

  const handleChange = (key: string, value: string) => {
    setEditedValues(prev => ({ ...prev, [key]: value }));
  };

  if (!nodeData) return null;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            Content
          </Text>
          <Flex gap="xs">
            {!editMode && (
              <Button size="xs" onClick={() => setEditMode(true)}>
                Edit
              </Button>
            )}
            <CloseButton onClick={onClose} />
          </Flex>
        </Flex>

        {editMode ? (
          <Stack>
            {Object.entries(editedValues).map(([key, value]) => (
              <Flex key={key} align="center" gap="xs">
                <Text w={100} ta="right" fw={500}>
                  {key}
                </Text>
                <TextInput
                  value={value}
                  onChange={e => handleChange(key, e.currentTarget.value)}
                  styles={{
                    input: { fontFamily: "monospace", fontSize: "12px" },
                  }}
                />
              </Flex>
            ))}

            <Flex gap="xs" justify="flex-end">
              <Button size="xs" color="green" onClick={handleSave}>
                Save
              </Button>
              <Button size="xs" color="red" onClick={() => setEditMode(false)}>
                Cancel
              </Button>
            </Flex>
          </Stack>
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
        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize maw={600}>
          <CodeHighlight
            code={jsonPathToString(nodeData?.path)}
            miw={350}
            mah={250}
            language="json"
            withCopyButton
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
