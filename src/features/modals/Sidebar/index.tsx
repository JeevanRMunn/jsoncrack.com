import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Drawer, Stack, Text, Flex, CloseButton, Button, ScrollArea, Textarea } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useFile from "../../../store/useFile";

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const Sidebar = ({ opened, onClose }: ModalProps) => {
  const [code, setCode] = React.useState<string>("// Sidebar content goes here");
  const [saving, setSaving] = React.useState<boolean>(false);
  const nodeData = useGraph(state => state.selectedNode);

  // normalize node data similar to NodeModal
  const normalizeNodeData = (nodeRows: any) => {
    if (!nodeRows || nodeRows.length === 0) return "{}";
    if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

    const obj: Record<string, any> = {};
    nodeRows?.forEach((row: any) => {
      if (row.type !== "array" && row.type !== "object") {
        if (row.key) obj[row.key] = row.value;
      }
    });
    return JSON.stringify(obj, null, 2);
  };

  // populate textarea when selected node or open state changes
  React.useEffect(() => {
    if (opened && nodeData) {
      setCode(normalizeNodeData(nodeData.text));
    }
  }, [opened, nodeData]);

  const handleCancel = async () => {
    if (nodeData) {
      setCode(normalizeNodeData(nodeData.text));
    }
    onClose();
  };

  const handleSave = async () => {
    if (!nodeData) return;
    setSaving(true);
    
    try{
      // try parse Json, on fail keep raw string
      let payloadContent: any;
      try{
        payloadContent = JSON.parse(code);
      } catch {
        payloadContent = code;
      }

      const pathArray = Array.isArray(nodeData.path) 
        ? nodeData.path.map(String)
        : [String(nodeData.path)];
      
      useJson.getState().updateJson(pathArray, payloadContent);

      const isPlainObject = (v: any) => v && typeof v === "object" && !Array.isArray(v);

      let existingContent: any;
      try{
        existingContent = JSON.parse(normalizeNodeData(nodeData.text));
      }catch{
        existingContent = normalizeNodeData(nodeData.text);
      }

      const newValue = isPlainObject(existingContent) && isPlainObject(payloadContent)
        ? { ...existingContent, ...payloadContent }
        : payloadContent;

      const updatedJsonString  = useJson.getState().getJson();
      useFile.getState().setContents({ contents: updatedJsonString, skipUpdate: false});

      const graphState = useGraph.getState() as any;
      if (typeof graphState.updateNode === "function") {
        graphState.updateNode(pathArray, newValue);
      }else if(typeof graphState.setSelectedNode === "function"){
        const rowValue = typeof payloadContent === "string"
          ? payloadContent
          : JSON.stringify(payloadContent, null, 2);

        const sampleRow = Array.isArray(nodeData?.text) && nodeData.text.length
          ? nodeData.text[0]
          : { key: "", value: "", type: "string" };

        const newTextRow = [{
          ...sampleRow,
          key: "",
          value: rowValue,
          type: typeof payloadContent === "string" ? (sampleRow.type ?? "string") : (sampleRow.type ?? "object"),
        }];

        graphState.setSelectedNode({ ...nodeData, text: newTextRow as typeof nodeData.text });
      }

      
      onClose();
    } catch (error) {
      console.error("Error saving node data:", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal 
      size="auto" 
      opened={opened} 
      onClose={onClose} 
      centered 
      withCloseButton={false}
      closeOnClickOutside={false}
      overlayProps={{ style: { backgroundColor: "transparent" } }} // remove dim overlay
      transitionProps={{ duration: 0}}
     >
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
          <Text fz="md" fw={500}>
            Node Content
          </Text>
          <CloseButton onClick={onClose} />
          </Flex>
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs">
              <Button 
                size="xs" 
                variant="filled" 
                radius="sm" 
                style={{ backgroundColor: "#05cc20ff", color: "white" }} 
                onClick={handleSave}
                loading={saving}
              >
                Save
              </Button>
              <Button 
                size="xs" 
                variant="filled" 
                radius="sm" 
                style={{ backgroundColor: "#333333", color: "white" }} 
                onClick={handleCancel}>
                Cancel
              </Button>
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={600} maw={400}>
            <Textarea
              autosize
              minRows={4}
              value={code}
              onChange={(e) => setCode(e.currentTarget.value)}
              styles={{
                input: {
                  fontFamily: "monospace",
                  fontSize: 13,
                  backgroundColor: "#343434",
                  color: "white",
                  border: "1px solid #575757ff",
                  borderRadius: 4,
                  padding: 8,
                },
              }}
            />
          </ScrollArea.Autosize>
          <Text fz="sm" fw={500}>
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
      </Stack>
    </Modal>
  );
};

export default Sidebar;