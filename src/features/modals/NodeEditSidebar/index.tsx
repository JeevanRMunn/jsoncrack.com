import React from "react";
import { Button, Text, Input } from "@mantine/core";
import styled from "styled-components";
import useFile from "../../../store/useFile";
import { updateJsonByPath } from "../../editor/views/GraphView/lib/utils/updateJson";
import { useNodeEdit } from "../../editor/views/GraphView/stores/useNodeEdit";

const StyledSidebar = styled.div`
  position: fixed;
  right: 0;
  top: 0;
  height: 100vh;
  width: 350px;
  background: ${({ theme }) => theme.BACKGROUND_SECONDARY};
  border-left: 1px solid ${({ theme }) => theme.INTERACTIVE_NORMAL};
  display: flex;
  flex-direction: column;
  z-index: 1000;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.2);
`;

const StyledHeader = styled.div`
  padding: 16px;
  border-bottom: 1px solid ${({ theme }) => theme.INTERACTIVE_NORMAL};
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const StyledContent = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;

const StyledFooter = styled.div`
  padding: 16px;
  border-top: 1px solid ${({ theme }) => theme.INTERACTIVE_NORMAL};
  display: flex;
  gap: 8px;
`;

const StyledLabel = styled(Text)`
  margin-bottom: 8px;
  font-weight: 500;
  font-size: 12px;
`;

const StyledSection = styled.div`
  margin-bottom: 24px;
`;

export const NodeEditSidebar = () => {
  const editingNode = useNodeEdit(state => state.editingNode);
  const editingValue = useNodeEdit(state => state.editingValue);
  const editingRowIndex = useNodeEdit(state => state.editingRowIndex);
  const setEditingValue = useNodeEdit(state => state.setEditingValue);
  const cancelEdit = useNodeEdit(state => state.cancelEdit);
  const saveEdit = useNodeEdit(state => state.saveEdit);

  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);

  if (!editingNode) return null;

  const handleSave = () => {
    const result = saveEdit();
    if (result) {
      try {
        const json = JSON.parse(contents);
        const updated = updateJsonByPath(json, result.node.path, result.value);
        setContents({ contents: JSON.stringify(updated, null, 2) });
      } catch (error) {
        console.error("Failed to update JSON:", error);
        cancelEdit();
      }
    }
  };

  const handleCancel = () => {
    cancelEdit();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  const currentRow = editingNode.text[editingRowIndex ?? 0];

  return (
    <StyledSidebar>
      <StyledHeader>
        <Text fw={600} fz="lg">
          Edit Node
        </Text>
      </StyledHeader>

      <StyledContent>
        <StyledSection>
          <StyledLabel>Property</StyledLabel>
          <Input value={currentRow?.key || "value"} disabled placeholder="Property name" />
        </StyledSection>

        <StyledSection>
          <StyledLabel>Current Value</StyledLabel>
          <Input
            value={editingValue}
            onChange={e => setEditingValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter new value"
            autoFocus
          />
        </StyledSection>

        <StyledSection>
          <StyledLabel>Value Type</StyledLabel>
          <Input value={currentRow?.type || "unknown"} disabled placeholder="Value type" />
        </StyledSection>

        <StyledSection>
          <StyledLabel>JSON Path</StyledLabel>
          <Input
            value={editingNode.path?.join(".") || "root"}
            disabled
            placeholder="JSON path"
            style={{ fontSize: "11px" }}
          />
        </StyledSection>
      </StyledContent>

      <StyledFooter>
        <Button flex={1} variant="filled" color="green" size="sm" onClick={handleSave}>
          Save
        </Button>
        <Button flex={1} variant="default" size="sm" onClick={handleCancel}>
          Cancel
        </Button>
      </StyledFooter>
    </StyledSidebar>
  );
};
