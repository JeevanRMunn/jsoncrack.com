import React from "react";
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
  Group,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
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
  const setSelectedNode = useGraph.getState().setSelectedNode;
  const setContents = useFile.getState().setContents;
  const setJson = useJson.getState().setJson;

  const [editMode, setEditMode] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => {
    setEditMode(false);
    setDraft(normalizeNodeData(nodeData?.text ?? []));
  }, [nodeData?.text]);

  const saveChanges = async () => {
    if (!nodeData) return;

    try {
      const currentJson = useJson.getState().getJson();
      const parsed = JSON.parse(currentJson);

      // determine new value: try JSON.parse draft, otherwise treat as string
      let newValue: any;
      try {
        newValue = JSON.parse(draft);
      } catch (e) {
        newValue = draft;
      }

      const path = nodeData.path ?? [];

      // helper to set a value at a nested path (mutates obj)
      const setNested = (obj: any, pathArr: any[], value: any) => {
        if (!pathArr || pathArr.length === 0) {
          return value;
        }

        let parent = obj;
        for (let i = 0; i < pathArr.length - 1; i++) {
          const key = pathArr[i];
          if (parent[key] == null) {
            // create object or array depending on next key
            parent[key] = typeof pathArr[i + 1] === "number" ? [] : {};
          }
          parent = parent[key];
        }

        const last = pathArr[pathArr.length - 1];
        parent[last] = value;
        return obj;
      };

      let updated = parsed;

      // If node represents multiple rows with keys (an object with properties),
      // and the draft parsed to an object, update each edited key individually
      const hasKeys = nodeData.text.some(r => r.key !== null && typeof r.key !== "undefined");

      if (hasKeys && newValue && typeof newValue === "object" && !Array.isArray(newValue)) {
        // For each key edited, set parsed[path + key] = newValue[key]
        Object.keys(newValue).forEach(k => {
          const keyPath = [...path, k];
          setNested(updated, keyPath, newValue[k]);
        });
      } else {
        // Fallback: replace value at path (or merge at root)
        const setByPath = (obj: any, pathArr: any[], value: any) => {
          // If path is empty, merge into root object when both are plain objects
          if (!pathArr || pathArr.length === 0) {
            if (
              obj &&
              typeof obj === "object" &&
              !Array.isArray(obj) &&
              value &&
              typeof value === "object" &&
              !Array.isArray(value)
            ) {
              return { ...obj, ...value };
            }
            return value;
          }

          const last = pathArr[pathArr.length - 1];
          let parent: any = obj;
          for (let i = 0; i < pathArr.length - 1; i++) {
            if (parent == null) break;
            parent = parent[pathArr[i]];
          }

          if (!parent || typeof last === "undefined") return obj;

          // If target is an object and value is an object, merge keys instead of replacing
          if (
            parent[last] &&
            typeof parent[last] === "object" &&
            !Array.isArray(parent[last]) &&
            value &&
            typeof value === "object" &&
            !Array.isArray(value)
          ) {
            parent[last] = { ...parent[last], ...value };
          } else {
            parent[last] = value;
          }

          return obj;
        };

        updated = setByPath(parsed, path, newValue);
      }
      const updatedJson = JSON.stringify(updated, null, 2);

      // update editor contents and the canonical json which will reparse graph
      setContents({ contents: updatedJson, hasChanges: true, skipUpdate: true });
      setJson(updatedJson);

      // re-select node by path after graph refresh
      const found = useGraph.getState().nodes.find(n => JSON.stringify(n.path) === JSON.stringify(path));
      if (found) setSelectedNode(found as NodeData);

      setEditMode(false);
    } catch (error) {
      // swallow - could show toast in future
      console.warn("Failed to save node changes", error);
    }
  };

  const cancelChanges = () => {
    setDraft(normalizeNodeData(nodeData?.text ?? []));
    setEditMode(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Group spacing="xs">
              {!editMode && (
                <Button size="xs" variant="outline" onClick={() => setEditMode(true)}>
                  Edit
                </Button>
              )}
              {editMode && (
                <>
                  <Button size="xs" color="green" onClick={saveChanges}>
                    Save
                  </Button>
                  <Button size="xs" color="gray" variant="outline" onClick={cancelChanges}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {!editMode ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Textarea
                minRows={6}
                maxRows={20}
                value={draft}
                onChange={e => setDraft(e.currentTarget.value)}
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
