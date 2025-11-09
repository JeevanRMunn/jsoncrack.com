import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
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

  // read updateNode permissively from the store (store may not declare it on the typed interface)
  const updateNode: any = useGraph((state: any) => state.updateNode);

  const [isEditing, setIsEditing] = React.useState(false);

  const [tempJson, setTempJson] = React.useState<string>(
    nodeData ? normalizeNodeData(nodeData.text) : ""
  );

  // When a different node is selected while the modal is open, reset the editor
  React.useEffect(() => {
    setIsEditing(false);
    setTempJson(nodeData ? normalizeNodeData(nodeData.text) : "");
  }, [nodeData?.id]);

  const handleSave = () => {
    try {
      const parsed = JSON.parse(tempJson);

      // Update the app's JSON (this will re-run the parser and update the graph)
      const currentJson = useJson.getState().getJson();
      const parsedRoot = JSON.parse(currentJson);

      const path = nodeData?.path ?? [];
      let updatedJsonStr = "";
      if (!path || path.length === 0) {
        // replace root
        updatedJsonStr = JSON.stringify(parsed, null, 2);
        useJson.getState().setJson(updatedJsonStr);
      } else {
        // navigate to parent and set the new value
        let target: any = parsedRoot;
        for (let i = 0; i < path.length - 1; i++) {
          const seg: any = path[i];
          target = target[seg];
        }
        const last: any = path[path.length - 1];
        target[last] = parsed;
        updatedJsonStr = JSON.stringify(parsedRoot, null, 2);
        useJson.getState().setJson(updatedJsonStr);
      }

      // Update the editor contents directly so the left-side editor reflects the change
      if (updatedJsonStr) {
        useFile.setState({ contents: updatedJsonStr, hasChanges: false });
      }

      // keep local nodes in sync immediately if the updater exists
      if (typeof updateNode === "function" && nodeData) {
        updateNode(nodeData.id, parsed);
      }

      setIsEditing(false);
    } catch (err) {
      alert("Invalid JSON format!");
    }
  };

  const handleCancel = () => {
    setTempJson(normalizeNodeData(nodeData?.text ?? []));
    setIsEditing(false);
  };

  if (!nodeData) return null;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>

            <Flex gap="xs" align="center">
              {!isEditing && (
                <Button size="xs" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              )}
              {isEditing && (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" onClick={handleCancel}>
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
                autosize
                minRows={8}
                value={tempJson}
                onChange={e => setTempJson(e.currentTarget.value)}
              />
            ) : (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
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
