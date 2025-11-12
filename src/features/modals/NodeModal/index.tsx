import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, Flex, CloseButton, Button, TextInput, CopyButton, ActionIcon, Tooltip } from "@mantine/core";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useJson from "../../../store/useJson";
import useFile from "../../../store/useFile";

// Simple SVG icons
const CopyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>
);

// return json path in the format $["customer"]
const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const setJson = useJson(state => state.setJson);
  const currentJson = useJson(state => state.json);
  const setContents = useFile(state => state.setContents);
  const [isEditing, setIsEditing] = React.useState(false);
  const [formData, setFormData] = React.useState<{ [key: string]: any }>({});

  React.useEffect(() => {
    if (opened && nodeData) {
      // Extract editable fields from node data
      const editableData: { [key: string]: any } = {};
      
      nodeData.text?.forEach(row => {
        if (row.type !== "array" && row.type !== "object" && row.key) {
          editableData[row.key] = row.value;
        }
      });
      
      setFormData(editableData);
      setIsEditing(false);
    }
  }, [opened, nodeData]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleFieldChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    try {
      // Parse the current JSON from the editor
      const currentData = JSON.parse(currentJson);
      
      if (!nodeData?.path || nodeData.path.length === 0) {
        // If there's no path, we're editing the root
        const updatedJsonString = JSON.stringify(formData, null, 2);
        setJson(updatedJsonString);
        setContents({ contents: updatedJsonString, hasChanges: true, skipUpdate: true });
      } else {
        // Clone the current JSON to avoid mutating state directly
        const updatedData = JSON.parse(JSON.stringify(currentData));
        
        // Navigate to the node's location using the path
        let current = updatedData;
        for (let i = 0; i < nodeData.path.length - 1; i++) {
          current = current[nodeData.path[i]];
        }
        
        // Get the last key to update
        const lastKey = nodeData.path[nodeData.path.length - 1];
        const originalValue = current[lastKey];
        
        if (typeof originalValue === "object" && originalValue !== null && !Array.isArray(originalValue)) {
          // Merge the edited fields back into the object, preserving nested structures
          const mergedObject = { ...originalValue };
          
          Object.keys(formData).forEach(key => {
            mergedObject[key] = formData[key];
          });
          
          current[lastKey] = mergedObject;
        } else {
          // For primitive values, just replace
          current[lastKey] = formData[Object.keys(formData)[0]] || originalValue;
        }
        
        // Update both stores
        const updatedJsonString = JSON.stringify(updatedData, null, 2);
        setJson(updatedJsonString);
        setContents({ contents: updatedJsonString, hasChanges: true, skipUpdate: true });
      }
      
      setIsEditing(false);
      onClose();
    } catch (error) {
      console.error("Error saving changes:", error);
      alert("Failed to save changes. Please try again.");
    }
  };

  const handleCancel = () => {
    // Reset form data to original values
    const editableData: { [key: string]: any } = {};
    
    nodeData?.text?.forEach(row => {
      if (row.type !== "array" && row.type !== "object" && row.key) {
        editableData[row.key] = row.value;
      }
    });
    
    setFormData(editableData);
    setIsEditing(false);
  };

  return (
    <Modal 
      size="md" 
      opened={opened} 
      onClose={onClose} 
      centered 
      withCloseButton={false}
      styles={{
        content: { backgroundColor: "#1a1b1e" },
        body: { padding: "1.5rem" }
      }}
    >
      <Stack gap="lg">
        {/* Header with buttons */}
        <Flex justify="space-between" align="center">
          <Text size="lg" fw={600} c="white">
            Content
          </Text>
          <Flex gap="xs">
            {!isEditing ? (
              <>
                <Button size="xs" onClick={handleEdit} color="blue" variant="filled">
                  Edit
                </Button>
                <CloseButton onClick={onClose} size="md" iconSize={18} style={{ color: "white" }} />
              </>
            ) : (
              <>
                <Button size="xs" onClick={handleSave} color="green" variant="filled">
                  Save
                </Button>
                <Button size="xs" onClick={handleCancel} color="red" variant="filled">
                  Cancel
                </Button>
              </>
            )}
          </Flex>
        </Flex>

        {/* Editable fields */}
        <Stack gap="md">
          {Object.entries(formData).map(([key, value]) => (
            <TextInput
              key={key}
              label={key.charAt(0).toUpperCase() + key.slice(1)}
              value={String(value)}
              onChange={(e) => handleFieldChange(key, e.currentTarget.value)}
              disabled={!isEditing}
              styles={{
                label: { color: "#909296", fontSize: "0.875rem", fontWeight: 500 },
                input: { 
                  backgroundColor: "#25262b", 
                  borderColor: "#373a40",
                  color: "white",
                  "&:disabled": {
                    backgroundColor: "#1a1b1e",
                    color: "#909296",
                    opacity: 0.7
                  }
                }
              }}
            />
          ))}
        </Stack>

        {/* JSON Path (read-only) */}
        <Stack gap="xs">
          <Text size="sm" fw={500} c="#909296">
            JSON Path
          </Text>
          <Flex 
            align="center" 
            gap="xs" 
            p="sm" 
            style={{ 
              backgroundColor: "#25262b", 
              borderRadius: "4px",
              border: "1px solid #373a40"
            }}
          >
            <Text 
              size="sm" 
              ff="monospace" 
              c="white" 
              style={{ flex: 1, wordBreak: "break-all" }}
            >
              {jsonPathToString(nodeData?.path)}
            </Text>
            <CopyButton value={jsonPathToString(nodeData?.path)} timeout={2000}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? "Copied" : "Copy"} withArrow position="right">
                  <ActionIcon 
                    color={copied ? "teal" : "gray"} 
                    variant="subtle" 
                    onClick={copy}
                  >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                  </ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          </Flex>
        </Stack>
      </Stack>
    </Modal>
  );
};