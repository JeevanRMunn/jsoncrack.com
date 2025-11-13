import React from "react";
import styled from "styled-components";
import { MdCheck, MdClose } from "react-icons/md";
import { shouldUseTextarea } from "../../../../../lib/utils/nodeUpdater";

interface EditInputProps {
  nodeId: string;
  initialValue: string;
  onSave: (newValue: string) => void;
  onCancel: () => void;
}

const StyledEditContainer = styled.div`
  display: flex;
  gap: 4px;
  align-items: flex-start;
  padding: 2px 4px;
  background: ${({ theme }) => theme.BACKGROUND_NODE};
  border: 2px solid ${({ theme }) => theme.NODE_COLORS.NODE_KEY};
  border-radius: 3px;
  width: 100%;
  max-width: 300px;
`;

const StyledInput = styled.input`
  flex: 1;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.NODE_COLORS.TEXT};
  font-family: monospace;
  font-size: 12px;
  padding: 2px 4px;
  outline: none;
  min-width: 0;

  &::placeholder {
    color: ${({ theme }) => theme.NODE_COLORS.DIVIDER};
  }
`;

const StyledTextarea = styled.textarea`
  flex: 1;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.NODE_COLORS.TEXT};
  font-family: monospace;
  font-size: 12px;
  padding: 2px 4px;
  outline: none;
  resize: vertical;
  min-height: 40px;
  max-height: 120px;
  min-width: 0;

  &::placeholder {
    color: ${({ theme }) => theme.NODE_COLORS.DIVIDER};
  }
`;

const StyledButton = styled.button`
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.7;
  transition: opacity 0.2s;
  flex-shrink: 0;

  &:hover {
    opacity: 1;
  }

  svg {
    width: 14px;
    height: 14px;
    color: ${({ theme }) => theme.NODE_COLORS.TEXT};
  }

  &[aria-label="Save"] svg {
    color: ${({ theme }) => theme.TEXT_POSITIVE};
  }

  &[aria-label="Cancel"] svg {
    color: ${({ theme }) => theme.TEXT_DANGER};
  }
`;

export const EditInput: React.FC<EditInputProps> = ({
  initialValue,
  onSave,
  onCancel,
}: EditInputProps) => {
  const [value, setValue] = React.useState(initialValue);
  const inputRef = React.useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const useTextarea = shouldUseTextarea(initialValue);

  React.useEffect(() => {
    // Auto-focus and select all text
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select?.();
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !useTextarea) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Enter" && useTextarea && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  const handleSave = () => {
    onSave(value);
  };

  return (
    <StyledEditContainer onClick={e => e.stopPropagation()}>
      {useTextarea ? (
        <StyledTextarea
          ref={inputRef as React.Ref<HTMLTextAreaElement>}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter value..."
        />
      ) : (
        <StyledInput
          ref={inputRef as React.Ref<HTMLInputElement>}
          type="text"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter value..."
        />
      )}
      <StyledButton onClick={handleSave} aria-label="Save" title="Save (Enter)">
        <MdCheck />
      </StyledButton>
      <StyledButton onClick={onCancel} aria-label="Cancel" title="Cancel (Escape)">
        <MdClose />
      </StyledButton>
    </StyledEditContainer>
  );
};
