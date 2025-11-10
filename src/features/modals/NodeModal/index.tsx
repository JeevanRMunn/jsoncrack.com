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
  TextInput,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { modify, applyEdits } from "jsonc-parser";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import type { NodeData } from "../../../types/graph";
import useGraphStore from "../../editor/views/GraphView/stores/useGraph";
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
  const json = useJson(state => state.json);

  const [editing, setEditing] = React.useState(false);
  const [value, setValue] = React.useState("");
  const [rows, setRows] = React.useState<
    { key: string | null; valueStr: string; type: string; editable: boolean }[]
  >([]);
  const [error, setError] = React.useState<string | null>(null);

  const buildRowsFromNode = React.useCallback(() => {
    try {
      const doc = JSON.parse(json || "{}");
      const path = nodeData?.path ?? [];

      const getAtPath = (obj: any, p: Array<string | number>) => {
        let cur = obj;
        for (const seg of p) {
          if (cur === undefined || cur === null) return undefined;
          cur = cur[seg as any];
        }
        return cur;
      };

      const subtree =
        path && path.length > 0
          ? getAtPath(doc, path)
          : nodeData
            ? getAtPath(doc, nodeData.path ?? [])
            : undefined;

      const newRows = (nodeData?.text ?? []).map(r => {
        const isComplex = r.type === "array" || r.type === "object";
        let display = "";

        if (!isComplex) {
          try {
            if (subtree && r.key != null && typeof subtree === "object") {
              const v = subtree[r.key as string];
              display = typeof v === "undefined" ? `${r.value ?? ""}` : `${v}`;
            } else if (subtree && nodeData?.text.length === 1 && r.key === null) {
              display = typeof subtree === "string" ? `${subtree}` : `${subtree}`;
            } else {
              display = `${r.value ?? ""}`;
            }
          } catch (e) {
            display = `${r.value ?? ""}`;
          }
        } else {
          if (r.type === "object") display = `{${r.childrenCount ?? 0} keys}`;
          else display = `[${r.childrenCount ?? 0} items]`;
        }

        return { key: r.key, valueStr: display, type: String(r.type), editable: !isComplex };
      });

      setRows(newRows);
      if (typeof subtree !== "undefined") setValue(JSON.stringify(subtree, null, 2));
      else setValue(normalizeNodeData(nodeData?.text ?? []));
    } catch (err) {
      setRows(
        (nodeData?.text ?? []).map(r => ({
          key: r.key,
          valueStr: `${r.value ?? ""}`,
          type: String(r.type),
          editable: r.type !== "array" && r.type !== "object",
        }))
      );
      setValue(normalizeNodeData(nodeData?.text ?? []));
    }
  }, [json, nodeData]);

  React.useEffect(() => {
    setError(null);
    setEditing(false);
    buildRowsFromNode();
  }, [nodeData, opened, json, buildRowsFromNode]);

  const handleEdit = () => {
    setEditing(true);
    setError(null);
  };

  const handleCancel = () => {
    setEditing(false);
    // restore rows and value from current json
    buildRowsFromNode();
    setError(null);
  };

  const handleSave = () => {
    if (!nodeData) return;
    try {
      const doc = JSON.parse(json || "{}");
      const path = nodeData.path ?? [];

      const getAtPath = (obj: any, p: Array<string | number>) => {
        let cur = obj;
        for (const seg of p) {
          if (cur === undefined || cur === null) return undefined;
          cur = cur[seg as any];
        }
        return cur;
      };

      const subtree =
        path && path.length > 0
          ? getAtPath(doc, path)
          : nodeData
            ? getAtPath(doc, nodeData.path ?? [])
            : undefined;

      const parseInput = (str: string, originalType?: string) => {
        const s = String(str).trim();
        try {
          // if original was string, keep as string
          if (originalType === "string") return s;
          if (originalType === "number") {
            const n = Number(s);
            if (Number.isNaN(n)) throw new Error("Invalid number");
            return n;
          }
          if (originalType === "boolean") {
            if (s.toLowerCase() === "true") return true;
            if (s.toLowerCase() === "false") return false;
            throw new Error("Invalid boolean");
          }
          if (originalType === "null") return null;

          // otherwise try JSON.parse (allow changing types)
          return JSON.parse(s);
        } catch (e) {
          // fallback: return raw string
          return s;
        }
      };

      let newJson = json;

      // leaf node (single value without key)
      if (nodeData.text.length === 1 && nodeData.text[0].key == null) {
        const newVal = parseInput(rows[0]?.valueStr ?? value, nodeData.text[0].type as string);
        const edits = modify(json, path, newVal, {
          formattingOptions: { insertSpaces: true, tabSize: 2 },
        });
        newJson = applyEdits(json, edits);
      } else {
        // object-like node: patch only own keys
        const updatedSubtree = subtree && typeof subtree === "object" ? { ...subtree } : {};
        rows.forEach(r => {
          if (!r.editable) return;
          if (r.key == null) return;
          const parsedVal = parseInput(r.valueStr, r.type);
          (updatedSubtree as any)[r.key] = parsedVal;
        });

        const edits = modify(json, path, updatedSubtree, {
          formattingOptions: { insertSpaces: true, tabSize: 2 },
        });
        newJson = applyEdits(json, edits);
      }

      // update stores
      useJson.getState().setJson(newJson);
      useFile.getState().setContents({ contents: newJson, hasChanges: false, skipUpdate: true });

      // refresh selectedNode in graph store
      const updatedNode = useGraphStore
        .getState()
        .nodes.find(n => JSON.stringify(n.path ?? []) === JSON.stringify(nodeData.path ?? []));
      if (updatedNode) useGraphStore.getState().setSelectedNode(updatedNode);

      // rebuild rows from new json
      setEditing(false);
      buildRowsFromNode();
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? "Invalid JSON");
    }
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="sm" fw={600}>
              Content
            </Text>
            <Flex align="center" style={{ gap: 8 }}>
              {!editing && (
                <Button size="sm" variant="filled" color="blue" onClick={handleEdit}>
                  Edit
                </Button>
              )}
              {editing && (
                <>
                  <Button size="sm" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="sm" color="red" variant="filled" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>

          <ScrollArea.Autosize mah={250} maw={600}>
            {!editing ? (
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            ) : (
              <Stack gap="xs">
                {rows
                  .filter(r => r.editable)
                  .map((r, idx) => (
                    <div key={`${r.key ?? "_"}-${idx}`} style={{ width: "100%" }}>
                      <Text fz="sm" fw={500} style={{ marginBottom: 8 }}>
                        {r.key ?? "value"}
                      </Text>
                      <TextInput
                        value={r.valueStr}
                        onChange={e => {
                          const copy = [...rows];
                          const globalIdx = rows.findIndex(rr => rr === r);
                          if (globalIdx === -1) return;
                          copy[globalIdx] = { ...copy[globalIdx], valueStr: e.currentTarget.value };
                          setRows(copy);
                        }}
                        variant="filled"
                        size="md"
                        style={{ width: "100%" }}
                      />
                    </div>
                  ))}
              </Stack>
            )}
          </ScrollArea.Autosize>
          {error && (
            <Text color="red" fz="xs">
              {error}
            </Text>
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
