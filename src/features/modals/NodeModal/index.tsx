import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, TextInput } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import styled from "styled-components";

// return object from json removing array and object fields
const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj: Record<string, unknown> = {};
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

// e.g. in src/features/modals/NodeModal/styles.tsx or reuse a shared styles file
export const StyledButtonBorder = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 28px;
  border-radius: 10px;
  border: 2px solid #1d4aa5ff; /* changed to red */
  background: transparent;
  padding: 2px;
  box-sizing: border-box;
  overflow: hidden; /* clip hover backgrounds inside the rounded border */
`;

// red variant for Cancel button border to match Edit look but red
export const StyledRedButtonBorder = styled(StyledButtonBorder)`
  border-color: #ff4d4d;
  width: 80px; /* slightly wider so Cancel has more room */
`;

// make the inner button fill the wrapper exactly and inherit the border radius
// Note: we intentionally don't create a styled-component from Mantine's Button
// because of typing/polymorphic issues with styled-components + Mantine types.
// Instead we style the Button via inline styles when rendering so it fills
// the border wrapper and gets the correct radius and padding.

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editedContent, setEditedContent] = React.useState<string | null>(null);
  const [editedName, setEditedName] = React.useState<string>("");
  const [editedColor, setEditedColor] = React.useState<string>("");

  // When the selected node data changes (for example after a graph re-parse),
  // clear any transient editedContent so the displayed content uses the
  // canonical `normalizeNodeData(nodeData)` value.
  React.useEffect(() => {
    setEditedContent(null);
  }, [nodeData]);

  React.useEffect(() => {
    // when entering edit mode, populate the name/color inputs from nodeData
    if (isEditing && nodeData) {
      try {
        const rootJson = useJson.getState().getJson();
        const root = JSON.parse(rootJson || "{}");
        let cur: any = root;
        const path = nodeData?.path;
        if (path && path.length) {
          for (const seg of path) {
            if (cur == null) break;
            cur = cur[seg as any];
          }
        }

        if (cur && typeof cur === "object") {
          setEditedName(String((cur as any).name ?? ""));
          setEditedColor(String((cur as any).color ?? ""));
        } else {
          // fallback to normalized primitive fields
          const parsed = JSON.parse(normalizeNodeData(nodeData.text ?? []));
          setEditedName((parsed && typeof parsed === "object" && "name" in parsed) ? String((parsed as any).name ?? "") : "");
          setEditedColor((parsed && typeof parsed === "object" && "color" in parsed) ? String((parsed as any).color ?? "") : "");
        }
      } catch (e) {
        setEditedName("");
        setEditedColor("");
      }
    }
  }, [isEditing, nodeData]);

  const saveEditedContent = () => {
    // Save the edited fields back into the global JSON at the node's path
    try {
      const rootJson = useJson.getState().getJson();
      const root = JSON.parse(rootJson || "{}");

      // Determine the existing node value from the root JSON at the node's path
      const path = nodeData?.path;
      let currentNodeValue: any = undefined;
      try {
        let cur: any = root;
        if (path && path.length) {
          for (const seg of path) {
            if (cur == null) {
              cur = undefined;
              break;
            }
            cur = cur[seg as any];
          }
        } else {
          cur = root;
        }
        currentNodeValue = cur;
      } catch (e) {
        currentNodeValue = undefined;
      }

      const newValue = (currentNodeValue && typeof currentNodeValue === "object")
        ? { ...currentNodeValue, name: editedName, color: editedColor }
        : { name: editedName, color: editedColor };

      const setAtPath = (obj: any, path?: Array<string | number>) => {
        if (!path || path.length === 0) {
          return newValue;
        }
        const copy = Array.isArray(obj) ? [...obj] : { ...obj };
        let cur: any = copy;
        for (let i = 0; i < path.length - 1; i++) {
          const seg = path[i] as any;
          if (cur[seg] === undefined) {
            // create object or array depending on next seg
            const nextSeg = path[i + 1];
            cur[seg] = typeof nextSeg === "number" ? [] : {};
          } else {
            // shallow copy to avoid mutating original
            cur[seg] = Array.isArray(cur[seg]) ? [...cur[seg]] : { ...cur[seg] };
          }
          cur = cur[seg];
        }
        const last = path[path.length - 1] as any;
        cur[last] = newValue;
        return copy;
      };

      const updated = setAtPath(root, nodeData?.path);

      const updatedJsonStr = JSON.stringify(updated, null, 2);

      // Update the editor contents store so the left editor/sidebar reflects changes immediately
      try {
        // setContents with skipUpdate=true avoids triggering another JSON->graph update loop
        const useFile = require("../../../store/useFile").default;
        useFile.getState().setContents({ contents: updatedJsonStr, hasChanges: false, skipUpdate: true });
      } catch (e) {
        // fallback: still set useJson so graph updates
      }

      useJson.getState().setJson(updatedJsonStr);

      // After setJson, the graph store has been updated synchronously (parser ran).
      // Find the corresponding node in the new nodes list and set it as selected
      // so UI (left sidebar) reflects the normalized node view immediately.
      try {
        const graph = useGraph.getState();
        const matchPath = JSON.stringify(nodeData?.path ?? []);
        const found = graph.nodes.find(n => JSON.stringify(n.path ?? []) === matchPath);
        if (found) {
          useGraph.getState().setSelectedNode(found);
        }
      } catch (e) {
        // ignore
      }

      // immediately reflect the updated node content in the modal while the
      // app re-parses the JSON and updates the graph's selected node.
      setEditedContent(JSON.stringify(newValue, null, 2));
      setIsEditing(false);
    } catch (err: any) {
      window.alert("Failed to save: " + (err?.message ?? String(err)));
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
              <Flex gap="8px" align="center">
                {/* Always-visible Cancel: closes modal when not editing, discards edits when editing */}
                <StyledRedButtonBorder>
                  <Button
                    size="xs"
                    variant="subtle"
                    color="#ff4d4d"
                    aria-label="cancel-edit"
                    data-testid="node-modal-cancel"
                    style={{ width: "100%", height: "100%", minWidth: 0, borderRadius: "inherit", padding: "0 8px" }}
                    onClick={() => {
                      if (isEditing) {
                        setEditedContent(null);
                        setIsEditing(false);
                        // eslint-disable-next-line no-console
                        console.debug("Node modal: Cancel clicked, edits discarded");
                      } else {
                        // close modal when not editing
                        onClose?.();
                      }
                    }}
                  >
                    Cancel
                  </Button>
                </StyledRedButtonBorder>

                {!isEditing ? (
                  <div>
                    <StyledButtonBorder>
                      <Button
                        size="xs"
                        variant="subtle"
                        color="#416cedff"
                        style={{ width: "100%", height: "100%", minWidth: 0, borderRadius: "inherit", padding: "0 8px" }}
                        onClick={() => {
                          setEditedContent(normalizeNodeData(nodeData?.text ?? []));
                          setIsEditing(true);
                        }}
                      >
                        Edit
                      </Button>
                    </StyledButtonBorder>
                  </div>
                ) : (
                  <StyledButtonBorder>
                    <Button size="xs" style={{ width: "100%", height: "100%", minWidth: 0, borderRadius: "inherit", padding: "0 8px" }} onClick={() => saveEditedContent()}>
                      Save
                    </Button>
                  </StyledButtonBorder>
                )}

                <CloseButton onClick={onClose} />
              </Flex>
            </Flex>
              <ScrollArea.Autosize mah={250} maw={600}>
            {!isEditing ? (
              <CodeHighlight
                code={editedContent ?? normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
                ) : (
              <div>
                <TextInput
                  label="Name"
                  value={editedName}
                  onChange={ev => setEditedName(ev.currentTarget.value)}
                  mb="sm"
                />
                <TextInput
                  label="Color"
                  value={editedColor}
                  onChange={ev => setEditedColor(ev.currentTarget.value)}
                />
              </div>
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

