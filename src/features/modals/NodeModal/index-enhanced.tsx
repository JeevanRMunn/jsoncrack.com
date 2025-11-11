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
  Group,
  Alert,
  Tabs,
  Textarea,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import { MdError } from "react-icons/md";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import { parseNodeDataToObject, getValueAtPath } from "../../../lib/utils/jsonPathUpdater";
import styled from "styled-components";

const StyledFieldContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;

  label {
    font-size: 12px;
    font-weight: 500;
    color: ${({ theme }: any) => theme.INTERACTIVE_NORMAL};
  }
`;

const StyledJsonEditor = styled(Textarea)`
  font-family: 'Courier New', monospace !important;
  font-size: 12px !important;
  background: #f5f5f5 !important;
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

type EditMode = "fields" | "json";

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const [isEditing, setIsEditing] = React.useState(false);
  const [editMode, setEditMode] = React.useState<EditMode>("fields");
  const [editValues, setEditValues] = React.useState<Record<string, string>>({});
  const [allowedKeys, setAllowedKeys] = React.useState<string[]>([]);
  const [editJsonContent, setEditJsonContent] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const json = useJson(state => state.json);
  const setJson = useJson(state => state.setJson);

  // Reset to Node Details view when modal opens
  React.useEffect(() => {
    if (opened) {
      setIsEditing(false);
      setEditMode("fields");
      setError(null);
    }
  }, [opened]);

  React.useEffect(() => {
    if (nodeData && opened) {
      const nodeDataObj = parseNodeDataToObject(nodeData.text ?? []);
      setEditValues(nodeDataObj);
      setAllowedKeys(Object.keys(nodeDataObj));

      try {
        const parsed = JSON.parse(useJson.getState().json || "{}");
        const fullNode = getValueAtPath(parsed, nodeData.path);
        if (fullNode !== undefined && typeof fullNode === "object" && fullNode !== null) {
          // Filter to only show allowedKeys (fields in the Fields tab)
          const filtered: Record<string, any> = {};
          Object.keys(nodeDataObj).forEach(k => {
            if (k in fullNode) filtered[k] = fullNode[k];
            else filtered[k] = nodeDataObj[k];
          });
          setEditJsonContent(JSON.stringify(filtered, null, 2));
        } else {
          setEditJsonContent(normalizeNodeData(nodeData.text ?? []));
        }
      } catch (e) {
        setEditJsonContent(normalizeNodeData(nodeData.text ?? []));
      }
      setError(null);
    }
  }, [nodeData, opened]);

  // Sync JSON editor when editValues or allowedKeys change (e.g., when adding new properties)
  React.useEffect(() => {
    if (isEditing && editMode === "json") {
      // Rebuild JSON from current editValues when editing JSON tab
      const jsonObj: Record<string, any> = {};
      allowedKeys.forEach(k => {
        jsonObj[k] = editValues[k] ?? "";
      });
      setEditJsonContent(JSON.stringify(jsonObj, null, 2));
    }
  }, [editValues, allowedKeys, isEditing, editMode]);

  const handleEditClick = () => {
    setIsEditing(true);
    setEditMode("json");
    setError(null);
  };

  const handleFieldChange = (key: string, value: string) => {
    setEditValues(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleJsonEditorChange = (value: string) => {
    setEditJsonContent(value);
  };

  const validateAndParseJson = (jsonStr: string): any => {
    try {
      return JSON.parse(jsonStr);
    } catch (err) {
      throw new Error("Invalid JSON: " + (err instanceof Error ? err.message : "Unknown error"));
    }
  };

  const handleSave = () => {
    try {
      if (!nodeData || !nodeData.path) {
        setError("Unable to determine node path");
        return;
      }

      const currentJson = JSON.parse(json);
      const currentPath = nodeData.path;
      let targetObject = currentJson;

      // Navigate to the target object
      for (let i = 0; i < currentPath.length; i++) {
        const key = currentPath[i];
        if (!(key in targetObject)) {
          setError(`Path no longer exists in JSON`);
          return;
        }
        if (i < currentPath.length - 1) {
          targetObject = targetObject[key];
        }
      }

      const lastKey = currentPath[currentPath.length - 1];
      const targetNode = targetObject[lastKey];

      if (editMode === "fields") {
        // Field-by-field editing - only update allowed keys (the ones shown in the box)
        if (typeof targetNode === "object" && targetNode !== null) {
          // Update values
          allowedKeys.forEach(key => {
            const value = editValues[key];
            if (value === undefined) return; // skip if not present
            try {
              targetNode[key] = isNaN(Number(value)) ? value : Number(value);
            } catch {
              targetNode[key] = value;
            }
          });
          
          // Reorder: primitives first, then nested objects/arrays
          const primitives: any = {};
          const nested: any = {};
          
          Object.keys(targetNode).forEach(key => {
            const val = targetNode[key];
            if (typeof val === "object" && val !== null) {
              nested[key] = val;
            } else {
              primitives[key] = val;
            }
          });
          
          // Replace targetNode properties with reordered version
          Object.keys(targetNode).forEach(k => delete targetNode[k]);
          Object.keys(primitives).forEach(k => {
            targetNode[k] = primitives[k];
          });
          Object.keys(nested).forEach(k => {
            targetNode[k] = nested[k];
          });
        }
      } else {
        // Full JSON editing - merge all keys from edited JSON into existing node
        const newNodeContent = validateAndParseJson(editJsonContent);

        if (typeof newNodeContent === "object" && newNodeContent !== null) {
          // Merge all keys from edited JSON (includes new keys added in JSON editor)
          if (typeof targetNode === "object" && targetNode !== null) {
            // First, get original keys to detect deletions
            const originalKeys = Object.keys(targetNode);
            
            // Update/add keys from the new content
            Object.keys(newNodeContent).forEach(k => {
              const v = newNodeContent[k];
              try {
                targetNode[k] = isNaN(Number(v)) ? v : Number(v);
              } catch {
                targetNode[k] = v;
              }
            });
            
            // Delete keys that were in original but not in new content
            // BUT: Never delete nested objects or arrays - only delete primitive values
            originalKeys.forEach(k => {
              if (!(k in newNodeContent)) {
                // Only delete if the original value was primitive, not an object/array
                if (typeof targetNode[k] !== "object" || targetNode[k] === null) {
                  delete targetNode[k];
                }
              }
            });
            
            // Reorder: primitives first, then nested objects/arrays
            const primitives: any = {};
            const nested: any = {};
            
            Object.keys(targetNode).forEach(key => {
              const val = targetNode[key];
              if (typeof val === "object" && val !== null) {
                nested[key] = val;
              } else {
                primitives[key] = val;
              }
            });
            
            // Replace targetNode properties with reordered version
            Object.keys(targetNode).forEach(k => delete targetNode[k]);
            Object.keys(primitives).forEach(k => {
              targetNode[k] = primitives[k];
            });
            Object.keys(nested).forEach(k => {
              targetNode[k] = nested[k];
            });
          } else {
            setError("Target node is not an object and cannot be merged");
            return;
          }
        } else {
          setError("Node content must be an object");
          return;
        }
      }

      const updatedJson = JSON.stringify(currentJson, null, 2);

      // Update both JSON and file contents
      setJson(updatedJson);
      setContents({ contents: updatedJson, skipUpdate: false });

      setIsEditing(false);
      setError(null);

      // Close the modal completely instead of returning to Node Details
      onClose();

      console.log("Node updated successfully");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An error occurred while saving";
      setError(errorMessage);
      console.error("Error saving node:", err);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError(null);
    // Reset to original values
    if (nodeData) {
      const nodeDataObj = parseNodeDataToObject(nodeData.text ?? []);
      setEditValues(nodeDataObj);
      setEditJsonContent(normalizeNodeData(nodeData.text ?? []));
    }
  };

  const handleInternalClose = () => {
    // reset editing state so modal returns to "Node Details" when reopened
    try {
      handleCancel();
    } catch (e) {
      // swallow - handleCancel should exist and be safe
    }
    if (onClose) onClose();
  };

  return (
    <Modal size="lg" opened={opened} onClose={handleInternalClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Flex justify="space-between" align="center">
          <Text fz="sm" fw={600}>
            {isEditing ? "Edit Node" : "Node Details"}
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        {error && (
          <Alert icon={<MdError size={16} />} title="Error" color="red">
            {error}
          </Alert>
        )}

        {isEditing ? (
          // Edit mode with tabs
          <Tabs value={editMode} onChange={(val) => setEditMode(val as EditMode)}>
            <Tabs.List>
              {/* <Tabs.Tab value="fields">Fields</Tabs.Tab> */}
              <Tabs.Tab value="json">JSON</Tabs.Tab>
            </Tabs.List>


            {/* Fields Tab - Keeping as reference */}
            {/* 
            <Tabs.Panel value="fields" pt="md">
              <Stack gap="md">
                  {allowedKeys.map(key => (
                    <StyledFieldContainer key={key}>
                      <label>{key}</label>
                      <input
                        type="text"
                        value={editValues[key] ?? ""}
                        onChange={e => handleFieldChange(key, e.currentTarget.value)}
                        placeholder={`Enter ${key}`}
                        style={{
                          padding: "8px 10px",
                          border: "1px solid #ddd",
                          borderRadius: "4px",
                          fontSize: "14px",
                          fontFamily: "inherit",
                        }}
                      />
                    </StyledFieldContainer>
                  ))}

                <Stack gap="xs">
                  <Text fz="xs" fw={500}>
                    Add New Property
                  </Text>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      id="newKeyInput"
                      placeholder="Property name"
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        border: "1px solid #ddd",
                        borderRadius: "4px",
                        fontSize: "14px",
                      }}
                    />
                    <input
                      type="text"
                      id="newValueInput"
                      placeholder="Value"
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        border: "1px solid #ddd",
                        borderRadius: "4px",
                        fontSize: "14px",
                      }}
                    />
                    <Button
                      size="xs"
                      variant="light"
                      onClick={() => {
                        const keyInput = document.getElementById("newKeyInput") as HTMLInputElement;
                        const valueInput = document.getElementById("newValueInput") as HTMLInputElement;

                        if (keyInput?.value) {
                          const newKey = keyInput.value;
                          const newVal = valueInput?.value ?? "";
                          setEditValues(prev => ({ ...prev, [newKey]: newVal }));
                          setAllowedKeys(prev => (prev.includes(newKey) ? prev : [...prev, newKey]));
                          keyInput.value = "";
                          if (valueInput) valueInput.value = "";
                        }
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </Stack>

                <Group justify="flex-end" gap="xs">
                  <Button size="xs" variant="light" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                </Group>
              </Stack>
            </Tabs.Panel>
            */}
            <Tabs.Panel value="json" pt="md">
              <Stack gap="md">
                <div>
                  <Text fz="xs" fw={500} mb="xs">
                    Edit JSON Content
                  </Text>
                  <Textarea
                    value={editJsonContent}
                    onChange={e => handleJsonEditorChange(e.currentTarget.value)}
                    placeholder="Enter JSON object"
                    minRows={4}
                    maxRows={30}
                    autosize
                    styles={{
                      input: {
                        fontFamily: "'Courier New', monospace",
                        fontSize: "12px",
                        backgroundColor: "#2b2b2b",
                        color: "#ffffff",
                        border: "1px solid rgba(255,255,255,0.06)",
                      },
                    }}
                  />
                </div>

                <Group justify="flex-end" gap="xs">
                  <Button size="xs" variant="light" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button size="xs" onClick={handleSave}>
                    Save
                  </Button>
                </Group>
              </Stack>
            </Tabs.Panel>
          </Tabs>
        ) : (
          // View mode
          <Stack gap="xs">
            <Stack gap="xs">
              <Text fz="xs" fw={500}>
                Content
              </Text>
              <ScrollArea.Autosize mah={250} maw={600}>
                <CodeHighlight
                  code={normalizeNodeData(nodeData?.text ?? [])}
                  miw={350}
                  maw={600}
                  language="json"
                  withCopyButton
                />
              </ScrollArea.Autosize>
            </Stack>
            <Stack gap="xs">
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
            <Group justify="flex-end">
              <Button size="xs" onClick={handleEditClick}>
                Edit
              </Button>
            </Group>
          </Stack>
        )}
      </Stack>
    </Modal>
  );
};
