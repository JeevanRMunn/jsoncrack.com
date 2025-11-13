import React, { useEffect, useState } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, TextInput, Group } from "@mantine/core";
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
  // read common setters/actions if present on the store
  const setSelectedNode: any = useGraph((state: any) => state.setSelectedNode ?? null);
  const updateNode: any = useGraph((state: any) => state.updateNode ?? null);
  const setNodes: any = useGraph((state: any) => state.setNodes ?? null);
  const nodes: any = useGraph((state: any) => state.nodes ?? null);
   // Add this: read the currently selected node from the store
   const nodeData: any = useGraph((state: any) => state.selectedNode ?? null);
  // fallback to directly updating the zustand store if the above actions aren't available
  const zustandGetState: any = (useGraph as any).getState;
  const zustandSetState: any = (useGraph as any).setState;

  // helpers: derive label/color from possible node shapes
  const getNodeLabel = (n: any) => {
    return (
      n?.label ??
      n?.name ??
      n?.data?.name ??
      n?.props?.label ??
      // some nodes carry label inside text rows
      (Array.isArray(n?.text) && n.text.find((r: any) => r.key === "name")?.value) ??
      ""
    );
  };

  // Try many possible locations for color and fall back to #000000
  const extractHex = (s: string | undefined) => {
    if (!s || typeof s !== "string") return null;
    const m = s.match(/#([0-9a-fA-F]{3,8})/);
    return m ? (m[0].length === 4 ? expandShortHex(m[0]) : m[0]) : null;
  };
  const expandShortHex = (short: string) => {
    // "#abc" -> "#aabbcc"
    const hex = short.replace("#", "");
    if (hex.length !== 3) return short;
    return "#" + hex.split("").map(c => c + c).join("");
  };

  const getNodeColor = (n: any) => {
    if (!n) return "#000000";
    // direct known fields
    const direct =
      n?.color ??
      n?.data?.color ??
      n?.props?.color ??
      n?.style?.background ??
      n?.style?.backgroundColor ??
      n?.data?.style?.background ??
      n?.data?.style?.backgroundColor ??
      n?.style?.fill ??
      n?.props?.style?.fill;
    if (typeof direct === "string") {
      const h = extractHex(direct);
      if (h) return h;
    }

    // check text rows for a color field
    if (Array.isArray(n?.text)) {
      const colorRow = n.text.find((r: any) => /color|background|hex/i.test(String(r.key)));
      if (colorRow && colorRow.value) {
        const h = extractHex(String(colorRow.value));
        if (h) return h;
      }
      // fallback: any text row value containing a hex
      for (const r of n.text) {
        const h = extractHex(String(r.value));
        if (h) return h;
      }
    }

    // inspect label/name maybe contains hex (rare)
    const labelHex = extractHex(getNodeLabel(n));
    if (labelHex) return labelHex;

    return "#000000";
  };

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#000000");

  useEffect(() => {
    // initialize inputs when modal opens or selected node changes
    if (opened) {
      setIsEditing(false);
      setEditName(getNodeLabel(nodeData));
      setEditColor(getNodeColor(nodeData));
    }
  }, [opened, nodeData]);

  const handleSave = () => {
    if (!nodeData) return;
    const updatedNode = { ...nodeData, name: editName, label: editName, color: editColor };

    // existing: update useGraph nodes / selectedNode (keep your current logic)
    if (typeof updateNode === "function") {
      try { updateNode(nodeData.id, { name: editName, label: editName, color: editColor }); } catch {}
    }
    if (Array.isArray(nodes)) {
      const newNodes = nodes.map((n: any) => (n.id === nodeData.id ? { ...n, ...updatedNode } : n));
      if (typeof setNodes === "function") {
        try { setNodes(newNodes); } catch {}
      } else if (typeof zustandSetState === "function" && typeof zustandGetState === "function") {
        try {
          const prev = zustandGetState() || {};
          zustandSetState({ ...prev, nodes: newNodes });
        } catch {}
      }
    }
    if (typeof setSelectedNode === "function") {
      try { setSelectedNode(updatedNode); } catch {}
    } else if (typeof zustandSetState === "function" && typeof zustandGetState === "function") {
      try {
        const prev = zustandGetState() || {};
        zustandSetState({ ...prev, selectedNode: updatedNode });
      } catch {}
    }

    try {
      const jsonStore = useJson.getState();
      const raw = jsonStore?.json ?? "{}";
      const root = typeof raw === "string" ? JSON.parse(raw) : (raw || {});
      const path = nodeData?.path ?? [];

      // walk to parent of target
      let parent: any = root;
      for (let i = 0; i < Math.max(0, path.length - 1); i++) {
        const seg = path[i];
        if (parent == null) break;
        parent = parent[seg];
      }
      const lastSeg = path.length ? path[path.length - 1] : undefined;

      if (lastSeg === undefined) {
        if (typeof root === "object" && root !== null) root.color = editColor;
      } else if (typeof lastSeg === "string") {
        const oldKey = lastSeg;
        if (parent && Object.prototype.hasOwnProperty.call(parent, oldKey)) {
          const current = parent[oldKey];
          const newKey = editName && editName !== oldKey ? editName : oldKey;
          if (typeof current === "object" && current !== null) {
            current.color = editColor;
            parent[newKey] = current;
          } else {
            parent[newKey] = { value: current, color: editColor };
          }
          if (newKey !== oldKey) delete parent[oldKey];
        }
      } else if (typeof lastSeg === "number") {
        const idx = lastSeg;
        if (Array.isArray(parent) && parent[idx] !== undefined) {
          const current = parent[idx];
          if (typeof current === "object" && current !== null) {
            current.color = editColor;
            if (editName) current.name = editName;
          } else {
            parent[idx] = { value: current, color: editColor, name: editName || undefined };
          }
        }
      }

      const newJsonString = JSON.stringify(root, null, 2);
      // update JSON store (which calls setGraph internally) — keep direct setGraph as a fallback
      const setJson = useJson.getState().setJson;
      if (typeof setJson === "function") {
        setJson(newJsonString);
      } else {
        useJson.setState({ json: newJsonString, loading: false });
      }

      // update editor contents (left JSON pane) so changes appear immediately
      try {
        const setContents = (useFile as any).getState?.().setContents ?? (useFile as any).setContents;
        if (typeof setContents === "function") {
          // setContents expects an object { contents, hasChanges?, skipUpdate?, format? }
          setContents({ contents: newJsonString, hasChanges: true, skipUpdate: false });
        } else {
          // fallback direct setState
          (useFile as any).setState?.({ contents: newJsonString, hasChanges: true });
        }
      } catch {
        /* noop */
      }
      
      // ensure graph is rebuilt immediately from new JSON (fallback / extra guarantee)
      const graphStateGetter = (useGraph as any).getState?.();
      if (graphStateGetter && typeof graphStateGetter.setGraph === "function") {
        try {
          graphStateGetter.setGraph(newJsonString);
        } catch {
          /* noop */
        }
      }

      // pull rebuilt nodes from graph store and set selected node so preview updates immediately
      const afterGraph = (useGraph as any).getState?.();
      const rebuiltNodes: any[] = afterGraph?.nodes ?? [];
      // find by id else by path
      const found =
        rebuiltNodes.find(n => n.id === nodeData.id) ??
        rebuiltNodes.find(n => JSON.stringify(n.path) === JSON.stringify(nodeData.path));

      if (found) {
        try {
          if (typeof setNodes === "function") setNodes(rebuiltNodes);
        } catch {}
        try {
          if (typeof setSelectedNode === "function") setSelectedNode(found);
          else (useGraph as any).setState?.({ selectedNode: found });
        } catch {}
      }     
    } catch (err) {
      // keep silent in UI; log when debugging
      // console.warn("Failed to update JSON store from NodeModal:", err);
    }
    
    // if we got here and nothing updated nodes, log for debugging
    setIsEditing(false);
  };

  const handleCancel = () => {
    // discard local edits
    setEditName((nodeData as any)?.label ?? (nodeData as any)?.name ?? "");
    setEditColor((nodeData as any)?.color ?? "#000000");
    setIsEditing(false);
  };

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            {/* Right-side controls: edit/save/cancel to the left, close button always visible on the far right */}
            <Group gap="xs" align="center">
              {!isEditing ? (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    // initialize edit inputs from current node before entering edit mode
                    setEditName(getNodeLabel(nodeData));
                    setEditColor(getNodeColor(nodeData));
                    setIsEditing(true);
                  }}
                >
                  Edit
                </Button>
              ) : (
                <>
                  <Button size="xs" color="green" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" color="red" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              {/* Always keep the close X on the far right */}
              <CloseButton onClick={onClose} aria-label="Close" />
            </Group>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              // Editing controls: name and color (both text inputs; color expects hex string)
              <Stack gap="xs">
                <TextInput
                  label="Name"
                  value={editName}
                  onChange={e => setEditName(e.currentTarget.value)}
                  size="sm"
                />
                <TextInput
                  label="Color (hex, e.g. #ff0000)"
                  value={editColor}
                  onChange={e => setEditColor(e.currentTarget.value)}
                  size="sm"
                />
              </Stack>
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
