import React, { useState } from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  Button,
  Textarea,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { useEffect } from "react";

const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, any> = {};
  nodeRows?.forEach((row) => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map((seg) => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph((state) => state.selectedNode);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(normalizeNodeData(nodeData?.text ?? []));

  // keep draft in sync when nodeData changes
  useEffect(() => {
    setDraft(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData]);

  const handleSave = () => {
    try {
      const currentJsonStr = useJson.getState().getJson();
      const currentJson = JSON.parse(currentJsonStr || "{}");

      // try to parse the draft as JSON; fall back to raw string when parse fails
      let newValue: any = undefined;
      try {
        newValue = JSON.parse(draft);
      } catch (e) {
        // it's ok if it's not valid JSON — treat as string
        newValue = draft;
      }

      const getAtPath = (obj: any, path: NodeData["path"]) => {
        if (!path || path.length === 0) return obj;
        let cur = obj;
        for (let i = 0; i < path.length; i++) {
          if (cur === undefined || cur === null) return undefined;
          cur = cur[path[i] as any];
        }
        return cur;
      };

      const existingValue = getAtPath(currentJson, nodeData?.path);

      // If the existing value is an object (not array) and the user provided an object,
      // merge the edited keys into the existing object to preserve nested nodes.
      if (
        existingValue &&
        typeof existingValue === "object" &&
        !Array.isArray(existingValue) &&
        newValue &&
        typeof newValue === "object" &&
        !Array.isArray(newValue)
      ) {
        newValue = { ...existingValue, ...newValue };
      }

      const setAtPath = (obj: any, path: NodeData["path"], value: any) => {
        if (!path || path.length === 0) {
          return value;
        }

        // create a shallow copy of the root (array or object)
        const rootCopy = Array.isArray(obj) ? [...obj] : { ...(obj ?? {}) };
        let cur: any = rootCopy;

        for (let i = 0; i < path.length; i++) {
          const seg = path[i];
          const isLast = i === path.length - 1;

          // Helper to produce an empty container for the next segment
          const makeContainer = (nextSeg: any) => (typeof nextSeg === "number" ? [] : {});

          if (typeof seg === "number") {
            // Ensure current is an array
            if (!Array.isArray(cur)) {
              // If current isn't array, convert it to an array and continue
              // This will mutate rootCopy structure to match the path
              // NOTE: this is a best-effort conversion; ideally the path matches the JSON shape
              // Find parent and assign a new array if possible (handled by assignment below)
            }

            if (isLast) {
              cur[seg] = value;
            } else {
              let next = cur[seg];
              if (next === undefined || next === null || typeof next !== "object") {
                next = makeContainer(path[i + 1]);
              } else {
                next = Array.isArray(next) ? [...next] : { ...next };
              }
              cur[seg] = next;
              cur = next;
            }
          } else {
            // string key
            if (isLast) {
              cur[seg] = value;
            } else {
              let next = cur[seg];
              if (next === undefined || next === null || typeof next !== "object") {
                next = makeContainer(path[i + 1]);
              } else {
                next = Array.isArray(next) ? [...next] : { ...next };
              }
              cur[seg] = next;
              cur = next;
            }
          }
        }

        return rootCopy;
      };

      const newJson = setAtPath(currentJson, nodeData?.path, newValue);

      const newJsonStr = JSON.stringify(newJson, null, 2);
      useJson.getState().setJson(newJsonStr);

      // update the main editor contents so the left-side editor reflects the change
      try {
        useFile.getState().setContents({ contents: newJsonStr, hasChanges: false, skipUpdate: true });
      } catch (e) {
        // ignore if setContents fails for some reason in this context
        // eslint-disable-next-line no-console
        console.error("Failed to sync editor contents after node save", e);
      }

      // refresh the selected node so its displayed content updates in the graph view.
      // Find the node with the same path in the rebuilt nodes and re-select it.
      try {
        const isSamePath = (a?: NodeData["path"], b?: NodeData["path"]) => {
          if (!a && !b) return true;
          if (!a || !b) return false;
          if (a.length !== b.length) return false;
          for (let i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) return false;
          }
          return true;
        };

        // nodes should be updated synchronously by useJson.setJson -> useGraph.setGraph
        const nodes = useGraph.getState().nodes;
        const matched = nodes.find(n => isSamePath(n.path, nodeData?.path));
        if (matched) {
          useGraph.getState().setSelectedNode(matched);
        }
      } catch (e) {
        // non-fatal: log for debugging
        // eslint-disable-next-line no-console
        console.error("Failed to refresh selected node after save", e);
      }
      setIsEditing(false);
    } catch (error) {
      // if something goes wrong, keep editing and log error
      // you might want to show a toast here in future
      // console.error will show the error in devtools
      // eslint-disable-next-line no-console
      console.error("Failed to save node edit", error);
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex gap="xs">
              {isEditing ? (
                <>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="xs" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.currentTarget.value)}
                autosize
                minRows={6}
                styles={{ input: { fontFamily: "monospace" } }}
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