import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Button,
  Group,
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Textarea,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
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
  const setContents = useFile(state => state.setContents);
  const getJson = useJson(state => state.getJson);

  const [isEditing, setIsEditing] = React.useState(false);
  const [editedValue, setEditedValue] = React.useState("");

  React.useEffect(() => {
    if (!opened) {
      setIsEditing(false);
      setEditedValue("");
    }
  }, [opened]);

  const handleEdit = () => {
    setEditedValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(true);
  };

  const handleSave = () => {
    try {
      const newValue = JSON.parse(editedValue);
      let fullJson = JSON.parse(getJson());

      const path = nodeData?.path;
      if (path && path.length > 0) {
        let current = fullJson;
        for (let i = 0; i < path.length - 1; i++) {
          current = current[path[i]];
        }
        current[path[path.length - 1]] = newValue;
      } else {
        fullJson = newValue;
      }

      setContents({ contents: JSON.stringify(fullJson, null, 2) });
      setIsEditing(false);
      toast.success("Node updated successfully!");
    } catch (e) {
      toast.error("Invalid JSON format");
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
            Node Content
            <CloseButton onClick={onClose} />
          </Flex>
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            {!isEditing ? (
              <Button size="xs" onClick={handleEdit}>
                Edit
              </Button>
            ) : (
              <Group>
                <Button size="xs" onClick={handleCancel} color="#343a40">
                  Cancel
                </Button>
                <Button size="xs" onClick={handleSave} color="#2f9e44">
                  Save
                </Button>
              </Group>
            )}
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
              <>
                <Textarea
                  value={editedValue}
                  onChange={e => setEditedValue(e.currentTarget.value)}
                  minRows={5}
                  autosize
                  styles={{ input: { fontFamily: "monospace", fontSize: 12 } }}
                />
              </>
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
