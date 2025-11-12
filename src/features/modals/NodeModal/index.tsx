import React, { useState, useEffect, useRef } from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button, Textarea, Group } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { MdEdit } from "react-icons/md";
import styled from "styled-components";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";
import toast from "react-hot-toast";

const StyledEditTextarea = styled(Textarea)`
  font-family: monospace;
  font-size: 14px;
  font-weight: 500;
  width: 100%;
  max-width: 600px;
  min-width: 350px;

  & textarea {
    font-family: monospace;
    font-size: 14px;
    font-weight: 500;
    max-height: 250px;
    overflow: auto;
    resize: vertical;
  }
`;

// Native textarea styled to ensure we can control height precisely
const StyledNativeTextarea = styled.textarea`
  font-family: monospace;
  font-size: 14px;
  font-weight: 500;
  width: 100%;
  max-width: 600px;
  min-width: 350px;
  border-radius: 6px;
  border: 1px solid #302d2dff;
  outline: none;
  background: #302d2dff; /* light gray */
  color: ${({ theme }) => theme.TEXT_NORMAL};
  padding: 8px;
  box-sizing: border-box;
  overflow: hidden;
  resize: none;
`;

const StyledContentWrapper = styled.div`
  width: 100%;
  max-width: 600px;
  min-width: 350px;
`;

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
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Update editValue whenever nodeData changes or modal opens
  useEffect(() => {
    if (nodeData) {
      setEditValue(normalizeNodeData(nodeData?.text ?? []));
    }
  }, [nodeData, opened]);

  // Auto-resize textarea to fit content up to max-height
  useEffect(() => {
    if (!textareaRef.current) return;
    const ta = textareaRef.current;
    // reset height to measure scrollHeight
    ta.style.height = "auto";
    const scrollH = ta.scrollHeight;
    const newHeight = Math.min(scrollH, 250);
    // set the height to text content height (no extra padding)
    ta.style.height = `${newHeight}px`;
  }, [editValue, isEditing]);

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditValue(normalizeNodeData(nodeData?.text ?? []));
  };

  const handleSave = () => {
    try {
      if (!nodeData) {
        toast.error("No node selected");
        return;
      }

      const raw = useJson.getState().getJson();
      const jsonObj = JSON.parse(raw);

      const path = nodeData.path ?? [];

      const parseValueByType = (valueStr: string, type?: string) => {
        // try JSON first
        try {
          return JSON.parse(valueStr);
        } catch (e) {
          // fallback based on original type
          if (type === "string") return valueStr;
          if (type === "number") return Number(valueStr);
          if (type === "boolean") return valueStr === "true";
          if (type === "null") return null;
          // last resort, return as string
          return valueStr;
        }
      };

      let newVal: any = null;
      const rows = nodeData.text ?? [];

      if (rows.length === 1 && !rows[0].key) {
        // single value node
        newVal = parseValueByType(editValue, rows[0].type as string);
      } else {
        // object-like node: expect editValue to be JSON object
        try {
          newVal = JSON.parse(editValue);
        } catch (e) {
          toast.error("Edited content must be valid JSON for objects");
          return;
        }
      }

      // set value at path
      if (!path || path.length === 0) {
        // replace root
        useFile.getState().setContents({ contents: JSON.stringify(newVal, null, 2) });
      } else {
        let cur: any = jsonObj;
        for (let i = 0; i < path.length - 1; i++) {
          cur = cur[path[i] as any];
          if (cur === undefined) break;
        }
        const last = path[path.length - 1] as any;
        if (cur !== undefined) {
          cur[last] = newVal;
          useFile.getState().setContents({ contents: JSON.stringify(jsonObj, null, 2) });
        } else {
          toast.error("Unable to locate node path in JSON");
          return;
        }
      }

      toast.success("Node updated");
      setIsEditing(false);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error("Failed to save edits");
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
            <Flex gap="xs" align="center">
              {!isEditing && (
                <Button
                  size="xs"
                  variant="light"
                  leftSection={<MdEdit size="14" />}
                  onClick={handleEditClick}
                >
                  Edit
                </Button>
              )}
              {isEditing && (
                <>
                  <Button size="xs" color="blue" onClick={handleSave}>
                    Save
                  </Button>
                  <Button size="xs" variant="default" onClick={handleCancel}>
                    Cancel
                  </Button>
                </>
              )}
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            {isEditing ? (
              <StyledContentWrapper>
                <StyledNativeTextarea
                  ref={(el: HTMLTextAreaElement | null) => {
                    textareaRef.current = el;
                  }}
                  value={editValue}
                  onChange={(e) => setEditValue(e.currentTarget.value)}
                  placeholder="Enter new value"
                  autoFocus
                />
              </StyledContentWrapper>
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
