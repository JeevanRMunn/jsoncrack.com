import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput } from "@mantine/core";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { CodeHighlight } from "@mantine/code-highlight";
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
  const setSelectedNode = useGraph(state => state.setSelectedNode);

  // have an editing state
  const [isEditing, setIsEditing] = useState(false);
  const [rows, setRows] = useState(nodeData?.text ?? []);

  useEffect(() => {
    setRows(nodeData?.text ?? []);
    setIsEditing(false);
  }, [nodeData]);

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Flex align="center" gap="xs">
              <Text fz="xs" fw={500}>
                Content
              </Text>
              <Button size="xs" variant="subtle" onClick={() => setIsEditing(v => !v)}>
                {isEditing ? "Cancel" : "Edit"}
              </Button>
            </Flex>
            <CloseButton onClick={onClose} />
          </Flex>

          {isEditing ? (
            <Stack gap="xs">
              {rows?.map((row, i) => {
                const isComplex = row.type === "array" || row.type === "object";
                const hasMultiple = Array.isArray(row.to) && row.to.length > 1;

                if (!row.key || isComplex || hasMultiple) {
                  return null;
                }

                return (
                  <Flex key={i} align="flex-start" gap="sm">
                    <Text fz="xs" style={{ width: 160, marginTop: 8 }}>{row.key}</Text>
                    <TextInput
                      size="xs"
                      style={{ flex: 1 }}
                      value={row.value == null ? "" : String(row.value)}
                      onChange={e => {
                        const next = [...rows];
                        const val = e.currentTarget.value;
                        const asNumber = Number(val);
                        next[i] = { ...next[i], value: val !== "" && !Number.isNaN(asNumber) ? asNumber : (val !== "" ? val : null) };
                        setRows(next);
                      }}
                    />
                  </Flex>
                );
              })}

              <Flex justify="flex-end" gap="sm">
                <Button size="xs" variant="default" onClick={() => {
                  setRows(nodeData?.text ?? []);
                  setIsEditing(false);
                }}>Cancel</Button>

                <Button size="xs" onClick={() => {
                  if (!nodeData) {
                    return setIsEditing(false);
                  }

                  try {
                    const getJson = useJson.getState().getJson;
                    const setJson = useJson.getState().setJson;
                    const jsonStr = getJson();
                    const parsed = JSON.parse(jsonStr);

                    // navigate to the node's path
                    const path = nodeData.path ?? [];
                    let target: any = parsed;

                    for (let i = 0; i < path.length; i++) {
                      const seg = path[i];

                      if (typeof seg === "number") {
                        if (!Array.isArray(target))
                          break;
                        target = target[seg];
                      }
                      else {
                        // ensure object exists
                        if (typeof target[seg] === "undefined")
                          target[seg] = {};
                        target = target[seg];
                      }

                      if (typeof target === "undefined" || target === null)
                        break;
                    }

                    // apply edits for simple keys only
                    rows.forEach(row => {
                      if (!row.key) 
                        return;

                      if (row.type === "array" || row.type === "object") 
                        return;

                      if (Array.isArray(row.to) && row.to.length > 1) 
                        return; // skip multi-valued

                      if (target && typeof target === "object") {
                        target[row.key] = row.value;
                      }
                    });

                    const newJsonStr = JSON.stringify(parsed, null, 2);

                    // update editor contents so code view also reflects changes
                    try {
                      useFile.getState().setContents({ contents: newJsonStr, hasChanges: true });
                    }
                    catch (e) {
                      // fallback to direct json set
                      setJson(JSON.stringify(parsed, null, 2));
                    }
                  } 
                  catch (err) {
                    // if parse fails or any error, keep local state but do not crash
                    // eslint-disable-next-line no-console
                    console.error("Failed to save node edits", err);
                  }

                  setSelectedNode({ ...nodeData, text: rows });
                  setIsEditing(false);
                }}>Save</Button>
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
