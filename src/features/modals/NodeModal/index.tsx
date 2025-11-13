import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Textarea, Button} from "@mantine/core";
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

const updatePath = (jsonData: any, jsonPath: (string | number)[], result: any): any => {
  if (!Array.isArray(jsonPath) || jsonPath.length === 0) {
    return result;
  }

  const dup = JSON.parse(JSON.stringify(jsonData));
  let temp = dup;

  for (let i = 0; i < jsonPath.length - 1; i++) {
    temp = temp[jsonPath[i]];
  }

  temp[jsonPath[jsonPath.length - 1]] = result;
  return dup;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const values = useFile(state => state.contents);
  const setValues = useFile(state => state.setContents);
  const [changedValue, setchangedValue] = React.useState("");
  const [currentValue, setcurrentValue] = React.useState("");
  const [editing, setEditing] = React.useState(false);

  React.useEffect(() => {
    if (opened && nodeData) {
      setchangedValue(normalizeNodeData(nodeData?.text ?? []));
      setcurrentValue(normalizeNodeData(nodeData?.text ?? []));
      setEditing(false);
    }
  }, [nodeData, opened]);

  const save = () => {
    try {
      let temp: any;
      try {
        temp = JSON.parse(changedValue);
      } catch {
        temp = changedValue
      }

      const currJSON = JSON.parse(values);
      const originValue = nodeData?.path?.reduce((parameter: any, target: string | number) => parameter[target], currJSON);
      let result;

      if (originValue && typeof originValue === "object" && !Array.isArray(originValue) && typeof temp == "object" && !Array.isArray(temp)) {
        result = { ...originValue, ...temp};
      }
      else {
        result = temp;
      }

      const newJSON = updatePath(currJSON, nodeData?.path ?? [], result);
      setEditing(false);
      setValues({ contents: JSON.stringify(newJSON, null, 2), hasChanges: true});
      setcurrentValue( typeof result === "object" ? JSON.stringify(result, null, 2) : result);
    } catch (e) {
      
    }
  };
  const cancel = () => {setEditing(false), setchangedValue(currentValue)};
  const edit = () => {setEditing(true), setchangedValue(currentValue)};

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap = "xs" align = "center">
              {!editing && (
                <Button size="xs" color="blue" onClick={edit}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="xs" color="green" onClick={save}>
                    Save
                  </Button>
                  <Button size="xs" color="grey" onClick={cancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose}/>
            </Flex>
          </Flex>
            {!editing ? (
              <ScrollArea.Autosize mah={250} maw={600}>
              <CodeHighlight
                code={currentValue}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>
            ) : (
              <Textarea
                value={changedValue}
                onChange={(e) => setchangedValue(e.currentTarget.value)}
                minRows={5}
                maxRows={13}
              />
            )};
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
