import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Group, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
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
  // create a new state for the edit/save state, defaulting to false
  const [editing, setEditing] = useState(false);
  // setter and getter for json file
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  // create a record to store changes to the json
  const [values, setValues] = useState<Record<string, any>>({});

  // Reset values whenever nodeData changes
  useEffect(() => {
    const newValues = nodeData?.text.reduce((acc, node) => {
      if (['string', 'number', 'boolean'].includes(node.type) && node?.key) {
        acc[node.key] = node.value;
      }
      return acc;
    }, {} as Record<string, any>) || {};
    
    setValues(newValues);
    setEditing(false);
  }, [nodeData]);

  const saveNode = () => {
    // Go through each node and save the value
    if (!values || !nodeData?.path) return;
    
    try {
      // Parse the current JSON contents
      const json = JSON.parse(contents);
      
      // Navigate to the correct location in the JSON using the path
      // The path leads to the object itself, so we navigate all the way
      let current = json;
      for (let i = 0; i < nodeData.path.length; i++) {
        current = current[nodeData.path[i]];
      }
      
      // current now points to the object containing our properties
      // Update each value in both the JSON and the nodeData
      let nodes = nodeData?.text ?? [];
      for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (!node?.key) continue;

        switch (node.type) {
          case 'string':
            // write the string value to the node
            if (node.key in values) {
              node.value = values[node.key];
              current[node.key] = values[node.key];
            }
            break;
          case 'number':
            // if it's a number, cast the input to a number
            // if it doesnt cast properly, don't modify
            if (node.key in values) {
              let value: number = parseFloat(values[node.key] as string);
              if (value != null && !isNaN(value)) {
                node.value = value;
                current[node.key] = value;
              }
            }
            break;
          case 'boolean':
            // if it's a bool, check if the string is "true" or "false" (case insensitive)
            // if it's not "true" or "false", don't modify
            let value: string = (values[node.key] as string).toLowerCase().trim();
            if (value === "true") {
              node.value = "true" as string;
              current[node.key] = true;
            } else if (value === "false") {
              node.value = "false" as string;
              current[node.key] = false;
            }
            break;
          default:
            continue;
        }
      }
      
      // Update the file contents with the modified JSON
      setContents({ contents: JSON.stringify(json, null, 2) });
      setEditing(false);
    } catch (error) {
      console.error("Failed to save node:", error);
    }
  };

  
  return (
    <Modal size="auto" opened={opened} onClose={() => {onClose(); setEditing(false);}} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group gap="xs">
              {editing
                ?
                <>
                  <Button size="xs" color="green" onClick={saveNode}>
                  Save
                  </Button> 
                  <Button size="xs" color="red" onClick={() => setEditing(false)}>
                  Cancel
                  </Button>
                </>
                :
                <Button size="xs" color="gray" onClick={() => setEditing(true)}>
                Edit
                </Button>
              }
              <CloseButton onClick={() => {onClose(); setEditing(false);}} />
            </Group>
          </Flex>
          {editing 
            ?
            <>
            {nodeData?.text
            /* Only filter  */
            ?.filter(node => ['string', 'number', 'boolean'].includes(node.type) && node?.key)
            .map(node => (
              <TextInput
              key={node.key}
              label={node.key}
              defaultValue={node.value as string}
              onChange={event =>
                  setValues({...values, [node.key as string] : event.target.value})
              }
              />
            )) ?? null}
            </>
            :
            <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
          </ScrollArea.Autosize>
          }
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
