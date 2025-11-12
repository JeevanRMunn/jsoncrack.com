import React, { useState, useEffect } from "react";
import type { ModalProps } from "@mantine/core";
import { 
  Modal, 
  Stack, 
  Text, 
  Flex, 
  CloseButton, 
  Button, 
  Textarea,
  Alert,
  Group
} from "@mantine/core";
import { MdError, MdEdit, MdCheck } from "react-icons/md";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";

export const EditNodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode) as NodeData;
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);
  
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Helper function to get value at JSON path
  const getValueAtPath = (obj: any, path: any[]): any => {
    if (!path || path.length === 0) return obj;
    
    let current = obj;
    for (const segment of path) {
      if (current === null || current === undefined) return undefined;
      current = current[segment];
    }
    return current;
  };

  // Helper function to set value at JSON path
  const setValueAtPath = (obj: any, path: any[], newValue: any): any => {
    if (!path || path.length === 0) return newValue;
    
    const result = JSON.parse(JSON.stringify(obj));
    let current = result;
    
    for (let i = 0; i < path.length - 1; i++) {
      if (!current[path[i]]) {
        const nextSegment = path[i + 1];
        current[path[i]] = typeof nextSegment === 'number' ? [] : {};
      }
      current = current[path[i]];
    }
    
    current[path[path.length - 1]] = newValue;
    return result;
  };

  // Parse value based on original type and content
  const parseValue = (value: string, originalValue: any): any => {
    const trimmed = value.trim();
    
    if (trimmed.toLowerCase() === "null") return null;
    
    // If original was string, return as string
    if (typeof originalValue === "string") {
      return trimmed;
    }
    
    // If original was number, parse as number
    if (typeof originalValue === "number") {
      const num = Number(trimmed);
      if (isNaN(num)) throw new Error("Invalid number format");
      return num;
    }
    
    // If original was boolean, parse as boolean
    if (typeof originalValue === "boolean") {
      if (trimmed.toLowerCase() === "true") return true;
      if (trimmed.toLowerCase() === "false") return false;
      throw new Error("Invalid boolean value");
    }
    
    // For objects/arrays, parse as JSON
    if (typeof originalValue === "object") {
      try {
        return JSON.parse(trimmed);
      } catch {
        throw new Error("Invalid JSON format");
      }
    }
    
    return trimmed;
  };

  useEffect(() => {
    if (opened && nodeData) {
      try {
        const json = getJson();
        const parsedJson = JSON.parse(json);
        const currentValue = getValueAtPath(parsedJson, nodeData.path || []);
        
        if (currentValue === null) {
          setEditValue("null");
        } else if (typeof currentValue === "object") {
          setEditValue(JSON.stringify(currentValue, null, 2));
        } else {
          setEditValue(String(currentValue));
        }
        setError("");
      } catch (err) {
        setError("Failed to load current value");
        setEditValue("");
      }
    }
  }, [opened, nodeData, getJson]);

  const handleSave = async () => {
    if (!nodeData) return;

    setLoading(true);
    setError("");

    try {
      const json = getJson();
      const parsedJson = JSON.parse(json);
      const originalValue = getValueAtPath(parsedJson, nodeData.path || []);
      
      const newValue = parseValue(editValue, originalValue);
      
      let updatedJson;
      if (!nodeData.path || nodeData.path.length === 0) {
        updatedJson = newValue;
      } else {
        updatedJson = setValueAtPath(parsedJson, nodeData.path, newValue);
      }
      
      const updatedJsonString = JSON.stringify(updatedJson, null, 2);
      setContents({ contents: updatedJsonString });
      
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update value");
    } finally {
      setLoading(false);
    }
  };

  const getNodePath = () => {
    if (!nodeData?.path || nodeData.path.length === 0) return "Root";
    return nodeData.path.map(segment => 
      typeof segment === 'number' ? `[${segment}]` : `.${segment}`
    ).join('').replace(/^\./, '');
  };

  const getNodeType = () => {
    return nodeData?.text[0]?.type || "unknown";
  };

  return (
    <Modal 
      size="md" 
      opened={opened} 
      onClose={onClose} 
      centered 
      withCloseButton={false}
      title={
        <Flex align="center" gap="sm">
          <MdEdit size={20} />
          <Text fw={500}>Edit Node Value</Text>
        </Flex>
      }
    >
      <Stack gap="md">
        <Stack gap="xs">
          <Text fz="sm" fw={500} c="dimmed">
            Path: {getNodePath()}
          </Text>
          <Text fz="xs" c="dimmed">
            Type: {getNodeType()}
          </Text>
        </Stack>

        <Stack gap="xs">
          <Text fz="sm" fw={500}>
            Value
          </Text>
          <Textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            minRows={3}
            maxRows={10}
            autosize
            placeholder="Enter the new value..."
          />
        </Stack>

        {error && (
          <Alert icon={<MdError size={16} />} color="red" variant="light">
            {error}
          </Alert>
        )}

        <Group justify="space-between">
          <CloseButton onClick={onClose} />
          <Group gap="sm">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button 
              leftSection={<MdCheck size={16} />}
              onClick={handleSave}
              loading={loading}
            >
              Save Changes
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
};
