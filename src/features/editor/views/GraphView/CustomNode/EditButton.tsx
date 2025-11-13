import React from "react";
import styled from "styled-components";
import { MdEdit } from "react-icons/md";

interface EditButtonProps {
  nodeId: string;
  onStartEdit: () => void;
}

const StyledEditButtonWrapper = styled.div`
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 10;
`;

const StyledEditButtonElement = styled.button`
  background: ${({ theme }) => theme.NODE_COLORS.NODE_KEY};
  border: none;
  border-radius: 3px;
  padding: 2px 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.8;
  transition: opacity 0.2s ease-in-out;
  color: ${({ theme }) => theme.BACKGROUND_NODE};

  &:hover {
    opacity: 1;
    background: ${({ theme }) => theme.TEXT_POSITIVE};
  }

  &:active {
    transform: scale(0.95);
  }

  svg {
    width: 12px;
    height: 12px;
  }
`;

export const EditButton: React.FC<EditButtonProps> = ({ nodeId, onStartEdit }) => {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onStartEdit();
  };

  return (
    <StyledEditButtonWrapper>
      <StyledEditButtonElement
        onClick={handleClick}
        title="Edit value"
        aria-label={`Edit node ${nodeId}`}
      >
        <MdEdit />
      </StyledEditButtonElement>
    </StyledEditButtonWrapper>
  );
};
