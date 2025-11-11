import React, { useEffect, useState } from "react";
import {
  Modal,
  Stack,
  Text,
  Button,
  ScrollArea,
  TextInput,
  Group,
  Flex,
  CloseButton,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import toast from "react-hot-toast";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import type { NodeData } from "../../../types/graph";

/* Helper: build JSON-like string from key/value rows */
const simplify_node_data = (rows?: NodeData["text"]) => {
  if (!rows?.length) return "{}";
  if (rows.length === 1 && !rows[0].key) return String(rows[0].value);

  const obj: Record<string, any> = {};
  for (const r of rows) {
    if (r.type !== "array" && r.type !== "object" && r.key) obj[r.key] = r.value;
  }
  return JSON.stringify(obj, null, 2);
};

/* Helper: show readable JSON path like $["user"]["name"] */
const stringify_path = (path?: NodeData["path"]) => {
  if (!path?.length) return "$";
  return "$[" + path.map(p => (typeof p === "number" ? p : `"${p}"`)).join("][") + "]";
};

/* Helper: deep clone + replace value at path */
const update_at_path = (source: any, path: NodeData["path"], new_value: any) => {
  if (!path?.length) return new_value;
  const clone = JSON.parse(JSON.stringify(source));
  let cursor = clone;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (cursor[key] === undefined)
      cursor[key] = typeof path[i + 1] === "number" ? [] : {};
    cursor = cursor[key];
  }
  cursor[path[path.length - 1]] = new_value;
  return clone;
};

/* Convert node text into editable object form */
const make_editable = (rows?: NodeData["text"]) => {
  if (!rows?.length) return {};
  if (rows.length === 1 && !rows[0].key) return { value: rows[0].value };
  const result: Record<string, any> = {};
  for (const r of rows) {
    if (r.type !== "array" && r.type !== "object" && r.key)
      result[r.key] = r.value;
  }
  return result;
};

export const NodeModal = ({ opened, onClose }: { opened: boolean; onClose: () => void }) => {
  const node_data = useGraph(s => s.selectedNode);
  const file_text = useFile(s => s.contents);
  const set_file = useFile(s => s.setContents);

  const [edit_mode, set_edit_mode] = useState(false);
  const [form_data, set_form_data] = useState<Record<string, any>>({});
  const [snapshot_data, set_snapshot_data] = useState<Record<string, any>>({});

  // Initialize editable data when modal opens
  useEffect(() => {
    if (opened && node_data) {
      const editable = make_editable(node_data.text);
      set_form_data(editable);
      set_snapshot_data(editable);
      set_edit_mode(false);
    }
  }, [opened, node_data]);

  const cancel_edit = () => {
    set_form_data(snapshot_data);
    set_edit_mode(false);
  };

  const save_changes = () => {
    if (!node_data?.path) {
      toast.error("Cannot modify root node");
      return;
    }

    try {
      const current_json = JSON.parse(file_text);
      let updated_value: any =
        Object.keys(form_data).length === 1 && form_data.value !== undefined
          ? form_data.value
          : form_data;

      // Type correction
      const row = node_data.text[0];
      if (row.type === "number" && typeof updated_value === "string") {
        const num = Number(updated_value);
        if (!isNaN(num)) updated_value = num;
      } else if (row.type === "boolean" && typeof updated_value === "string") {
        const bool = updated_value.toLowerCase();
        updated_value = bool === "true" ? true : bool === "false" ? false : updated_value;
      } else if (row.type === "null" && updated_value === "null") {
        updated_value = null;
      }

      const new_json = update_at_path(current_json, node_data.path, updated_value);
      const new_json_str = JSON.stringify(new_json, null, 2);

      set_file({ contents: new_json_str, hasChanges: true });
      set_snapshot_data(form_data);
      set_edit_mode(false);
      toast.success("Node value updated");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save changes");
    }
  };

  const handle_input = (key: string, val: string) => {
    set_form_data(prev => ({ ...prev, [key]: val }));
  };

  const render_form = () => {
    if (!node_data?.text) return null;

    if (node_data.text.length === 1 && !node_data.text[0].key) {
      const row = node_data.text[0];
      return (
        <TextInput
          label="Value"
          value={form_data.value || ""}
          onChange={e => handle_input("value", e.target.value)}
          placeholder={`Enter ${row.type}`}
        />
      );
    }

    return node_data.text
      .filter(r => r.type !== "array" && r.type !== "object")
      .map((r, i) => (
        <TextInput
          key={i}
          label={r.key || "Value"}
          value={form_data[r.key!] || ""}
          onChange={e => handle_input(r.key!, e.target.value)}
          placeholder={`Enter ${r.type}`}
        />
      ));
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack gap="sm" pb="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>Content</Text>
          <Group>
            {!edit_mode ? (
              <Button size="xs" onClick={() => set_edit_mode(true)}>Edit</Button>
            ) : (
              <Group gap="xs">
                <Button size="xs" variant="outline" onClick={cancel_edit}>Cancel</Button>
                <Button size="xs" onClick={save_changes}>Save</Button>
              </Group>
            )}
            <CloseButton onClick={onClose} />
          </Group>
        </Flex>

        {edit_mode ? (
          <Stack gap="sm">{render_form()}</Stack>
        ) : (
          <ScrollArea.Autosize mah={250} maw={600}>
            <CodeHighlight
              code={simplify_node_data(node_data?.text ?? [])}
              language="json"
              withCopyButton
            />
          </ScrollArea.Autosize>
        )}

        <Text fz="xs" fw={500}>JSON Path</Text>
        <ScrollArea.Autosize maw={600}>
          <CodeHighlight
            code={stringify_path(node_data?.path)}
            language="json"
            withCopyButton
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
