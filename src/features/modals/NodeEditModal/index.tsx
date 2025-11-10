import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Flex, CloseButton, TextInput, Button } from "@mantine/core";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import { parse as parseJsonC, modify, applyEdits } from "jsonc-parser";

export const NodeEditModal = ({ opened, onClose }: ModalProps) => {
  const selectedNode = useGraph(state => state.selectedNode);
  // we'll persist edits back to the source JSON using useJson
  const getJson = useJson(state => state.getJson);
  const setJson = useJson(state => state.setJson);

  const [name, setName] = React.useState<string>("");
  const [color, setColor] = React.useState<string>("#ffffff");
  const [collision, setCollision] = React.useState<null | { oldKey: string; newKey: string; parentPath: any[] }>(null);

  React.useEffect(() => {
    if (selectedNode) {
      // infer name from first text row key or value
      const first = selectedNode.text?.[0];
      const inferredName = first?.key ?? (typeof first?.value === "string" ? String(first.value) : "");
      setName(inferredName ?? "");
      // existing color stored on node if any
      setColor((selectedNode as any).color ?? "#ffffff");
    }
  }, [selectedNode]);

  const jsonPathToString = (path?: any[]) => {
    if (!path || path.length === 0) return "$";
    const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
    return `$[${segments.join('][')}]`;
  };

  const handleSave = () => {
    if (!selectedNode) return onClose?.();

    try {
      let jsonText = getJson();

      // 1) Update name in source JSON
      const first = selectedNode.text?.[0];
      if (selectedNode.path && Array.isArray(selectedNode.path)) {
        // If the node has an internal property called "name", update that property value so other fields remain unchanged
        const nameRow = selectedNode.text?.find(r => r.key === "name");
        if (nameRow) {
          const edits = modify(jsonText, [...(selectedNode.path as any), "name"], name, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
          jsonText = applyEdits(jsonText, edits);
        } else if (first?.key !== null && selectedNode.text && selectedNode.text.length === 1) {
          // single-key property node (primitive) — rename the property key on the parent object
          const parentPath = (selectedNode.path as any).slice(0, -1);
          const rootObj = parseJsonC(jsonText) as any;

          // walk to parent object
          let parent = rootObj;
          for (const seg of parentPath) {
            parent = parent?.[seg];
            if (parent === undefined) break;
          }

          if (parent && typeof parent === "object" && !Array.isArray(parent)) {
            const oldKey = first.key as string;
            const newKey = name;
            if (oldKey !== newKey) {
              // collision handling: if newKey exists, prompt user choices
              if (Object.prototype.hasOwnProperty.call(parent, newKey)) {
                setCollision({ oldKey, newKey, parentPath });
                return; // wait for user action
              }
              // safer rename: set newKey to the existing value, then remove oldKey
              const value = parent ? parent[oldKey] : undefined;
              const editsSet = modify(jsonText, [...parentPath, newKey], value, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
              jsonText = applyEdits(jsonText, editsSet);
              const editsDel = modify(jsonText, [...parentPath, oldKey], undefined, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
              jsonText = applyEdits(jsonText, editsDel);
            }
          }
        } else {
          // fallback: set the value at node path (this updates single-value or nested values)
          const edits = modify(jsonText, selectedNode.path as any, name, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
          jsonText = applyEdits(jsonText, edits);
        }
      }

      // 2) Persist color as an actual property on the node (if node is an object)
      const hasKeys = selectedNode.text?.some(r => r.key !== null);
      if (hasKeys && selectedNode.path && Array.isArray(selectedNode.path)) {
        const editsColor = modify(jsonText, [...(selectedNode.path as any), "color"], color, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
        jsonText = applyEdits(jsonText, editsColor);
      } else if (first?.key !== null && selectedNode.path && Array.isArray(selectedNode.path)) {
        // primitive property: write a sibling property with suffix _color to avoid changing type
        const parentPath = (selectedNode.path as any).slice(0, -1);
        const keyName = first.key as string;
        const colorKey = `${keyName}_color`;
        const editsColor = modify(jsonText, [...parentPath, colorKey], color, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
        jsonText = applyEdits(jsonText, editsColor);
      }

      // write the new JSON back into the store which will re-run the parser
      setJson(jsonText);
      // also update the main editor contents so the left-hand JSON view updates immediately
      try {
        useFile.getState().setContents({ contents: jsonText, hasChanges: false, skipUpdate: true });
      } catch (e) {
        // ignore if editor isn't mounted
      }
    } catch (err) {
      // if anything fails, fall back to in-memory update
      const id = selectedNode.id;
      (useGraph.getState() as any).updateNode(id, { color, name });
      try {
        useFile.getState().setContents({ contents: getJson(), hasChanges: false, skipUpdate: true });
      } catch (e) {
        // ignore
      }
    }

    onClose?.();
  };

  const handleCollisionOverwrite = () => {
    if (!collision || !selectedNode) return;
    const { oldKey, newKey, parentPath } = collision;
    try {
      let jsonText = getJson();
      const rootObj = parseJsonC(jsonText) as any;
      let parent = rootObj;
      for (const seg of parentPath) {
        parent = parent?.[seg];
        if (parent === undefined) break;
      }
      const value = parent ? parent[oldKey] : undefined;
      // overwrite: set newKey (overwriting existing) then remove oldKey
      const editsSet = modify(jsonText, [...parentPath, newKey], value, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsSet);
      const editsDel = modify(jsonText, [...parentPath, oldKey], undefined, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsDel);
      // persist color similarly (sibling _color)
      const colorKey = `${newKey}_color`;
      const editsColor = modify(jsonText, [...parentPath, colorKey], color, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsColor);
      setJson(jsonText);
      setCollision(null);
      onClose?.();
    } catch (e) {
      setCollision(null);
    }
  };

  const handleCollisionAutoSuffix = () => {
    if (!collision || !selectedNode) return;
    const { oldKey, newKey, parentPath } = collision;
    try {
      let jsonText = getJson();
      const rootObj = parseJsonC(jsonText) as any;
      let parent = rootObj;
      for (const seg of parentPath) {
        parent = parent?.[seg];
        if (parent === undefined) break;
      }
      // find unique suffix
      let i = 1;
      let candidate = `${newKey}_${i}`;
      while (parent && Object.prototype.hasOwnProperty.call(parent, candidate)) {
        i += 1;
        candidate = `${newKey}_${i}`;
      }
      const value = parent ? parent[oldKey] : undefined;
      const editsSet = modify(jsonText, [...parentPath, candidate], value, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsSet);
      const editsDel = modify(jsonText, [...parentPath, oldKey], undefined, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsDel);
      const colorKey = `${candidate}_color`;
      const editsColor = modify(jsonText, [...parentPath, colorKey], color, { formattingOptions: { insertSpaces: true, tabSize: 2 } });
      jsonText = applyEdits(jsonText, editsColor);
      setJson(jsonText);
      setCollision(null);
      onClose?.();
    } catch (e) {
      setCollision(null);
    }
  };

  const handleCollisionCancel = () => {
    setCollision(null);
  };

  const handleCancel = () => {
    onClose?.();
  };

  return (
    // ensure edit modal renders above other modals by setting a high zIndex
    <Modal opened={opened} onClose={onClose} centered size="sm" withCloseButton={false} zIndex={2000}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            Edit Node
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        <TextInput label="Name" value={name} onChange={e => setName(e.currentTarget.value)} />

        <div>
          <Text fz="xs" fw={500} style={{ marginBottom: 6 }}>
            Color
          </Text>
          <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: 48, height: 36, border: "none", padding: 0 }} />
        </div>

        {collision ? (
          <Stack gap="xs">
            <Text fz="sm">A property named "{collision.newKey}" already exists. How would you like to proceed?</Text>
            <Flex justify="flex-end" gap="sm">
              <Button variant="outline" color="red" onClick={handleCollisionCancel}>
                Cancel
              </Button>
              <Button variant="default" onClick={handleCollisionAutoSuffix}>
                Auto-suffix
              </Button>
              <Button onClick={handleCollisionOverwrite}>Overwrite</Button>
            </Flex>
          </Stack>
        ) : (
          <Flex justify="flex-end" gap="sm">
            <Button variant="default" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save</Button>
          </Flex>
        )}
      </Stack>
    </Modal>
  );
};

export default NodeEditModal;
