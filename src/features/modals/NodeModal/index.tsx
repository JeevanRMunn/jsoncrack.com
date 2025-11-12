import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import { stringify } from "querystring";
import useFile from "../../../store/useFile";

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
  const globalJson = useJson(state => state.json)
  const setContents = useFile(state => state.setContents)
  
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedData, setEditedData] = React.useState("");
  const [originalData, setOriginalData] = React.useState("");

  const onEdit = () => {
    if(!nodeData){
      return;
    }

    const currentData = normalizeNodeData(nodeData?.text ?? []);
    setOriginalData(currentData);
    setEditedData(currentData);

    setIsEditing(true);
  };

  const onSave = () => {
    if (!nodeData || !nodeData.path) {
      return;
    }

    try { 
      const editedJson = JSON.parse(editedData);
      const internalJson = JSON.parse(globalJson);
 
      // move to current node
      let current = internalJson;
      const path = nodeData.path
      for(let i=0; i< path.length;i++){
        const segment = path[i];
        current = current[segment];
      }

      // update current by editedJson
      for(const [key, value] of Object.entries(editedJson)){
        if(key in current){
          current[key] = value;
        }

        //update current display
        nodeData.text?.forEach(row => {
          if (row.type !== "array" && row.type !== "object") {
            if (row.key == key 
              && (value === null || typeof value == "number" || typeof value == "string")) {
              row.value = value;
            }
          }
        });
      }

      console.log(normalizeNodeData(nodeData?.text ?? []));

      //console.log(stringify(current))
      const newGlobalJson = JSON.stringify(internalJson, null, 2);
      //update global json
      setContents({ contents: newGlobalJson, hasChanges:true });  

      setIsEditing(false);
    } catch (err) {
      // keep editing open on parse error; log for now
      console.error("Failed to parse edited JSON:", err);
      alert("Failed to parse edited JSON:" + err);
    }
  };

  const onCancel = () => {
    setEditedData(originalData)
    setIsEditing(false);
  };

  const onCloseNode = () => {
    setEditedData("")
    setOriginalData("")
    setIsEditing(false);
    onClose();
  };

  return (
    <Modal size="auto" opened={opened} onClose={onCloseNode} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Node Content
            </Text>
            <CloseButton onClick={onCloseNode} />
          </Flex>
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs">
              {
                !isEditing?(
                  <Button onClick={onEdit} color="blue" size="xs">Edit</Button>
                ):(
                  <>
                  <Button onClick={onSave} color="green" size="xs">Save</Button>
                  <Button onClick={onCancel} color="gray" size="xs">Cancel</Button>
                  </>
                )
              }
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
              {
                isEditing?(
                  <Textarea
                    value={editedData}
                    onChange={(e) => setEditedData(e.currentTarget.value)}
                    autosize
                    minRows={5}
                    maxRows={10}
                  />
                ):(
                  <CodeHighlight
                    code={normalizeNodeData(nodeData?.text ?? [])}
                    miw={350}
                    maw={600}
                    language="json"
                    withCopyButton
                  />
                )
              }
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
