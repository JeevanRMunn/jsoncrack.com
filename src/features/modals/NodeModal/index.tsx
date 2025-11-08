import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useJson from "../../../store/useJson";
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
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedValue, setEditedValue] = React.useState('');
  React.useEffect(() => {
    if (nodeData) {
      setEditedValue(normalizeNodeData(nodeData.text ?? []));
    }
  }, [nodeData]);
  const handleEdit = () => {
    setIsEditing(true);
    setEditedValue(normalizeNodeData(nodeData?.text ?? []));
  }
  const handleSave = () => {
    let value;
    try {
      value = JSON.parse(editedValue);
    }
    catch {
      value = editedValue
    }
    const {json, setJson} = useJson.getState();
    const obj = JSON.parse(json);
    const path = nodeData?.path ?? [];

    if (path.length === 0) {
      setJson(JSON.stringify(value, null, 2));
    }
    else {
      let currentObj: any = obj;
      for (let i = 0; i < path.length - 1; i++) {
        currentObj = currentObj[path[i]];
      }
      currentObj[path[path.length - 1]] = value;
      setJson(JSON.stringify(obj, null, 2));
    }
    setIsEditing(false);
  }

  const handleCancel = () => {
    setEditedValue(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  }
  
  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>      
            <Flex gap="xs" align="center">
              {!isEditing ? (
                <Button size="xs" onClick = {handleEdit}>
                  Edit
                </Button> 
                ) : (
                  <>
                    <Button size="xs" color="green" onClick = {handleSave}>
                      Save
                    </Button>
                    <Button size="xs" color="red" onClick = {handleCancel}>
                      Cancel
                    </Button>
                  </>
                )}
                <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value = {editedValue}
                onChange = {(e) => setEditedValue(e.target.value)}
                minRows = {4}
                autosize
                styles = {{
                  input: {
                    fontFamily: "monospace",
                    fontSize: '12px',
                  }
                }}
                style = {{ minWidth: 350, maxWidth: 600 }}
            />
          ) : (
            <CodeHighlight
              code={editedValue}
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
