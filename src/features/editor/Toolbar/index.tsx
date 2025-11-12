import React from "react";
import Link from "next/link";
import { Flex, Group } from "@mantine/core";
import styled from "styled-components";
import toast from "react-hot-toast";
import { AiOutlineFullscreen } from "react-icons/ai";
import { FaGithub } from "react-icons/fa6";
import { JSONCrackLogo } from "../../../layout/JsonCrackLogo";
import { FileMenu } from "./FileMenu";
import { ToolsMenu } from "./ToolsMenu";
import { ViewMenu } from "./ViewMenu";
import { StyledToolElement } from "./styles";
import useEditor from "../../../store/useEditor";
import EditorModal from "../EditorModal";
import { BiEdit, BiSave, BiX } from "react-icons/bi";

const StyledTools = styled.div`
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 4px;
  justify-content: space-between;
  height: 40px;
  padding: 4px 8px;
  background: ${({ theme }) => theme.TOOLBAR_BG};
  color: ${({ theme }) => theme.SILVER};
  z-index: 36;
  border-bottom: 1px solid ${({ theme }) => theme.SILVER_DARK};

  @media only screen and (max-width: 320px) {
    display: none;
  }
`;

function fullscreenBrowser() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {
      toast.error("Unable to enter fullscreen mode.");
    });
  } else if (document.exitFullscreen) {
    document.exitFullscreen();
  }
}

export const Toolbar = () => {
  const isEditing = useEditor(state => state.isEditing);
  const startEditing = useEditor(state => state.startEditing);
  const save = useEditor(state => state.save);
  const cancel = useEditor(state => state.cancel);

  return (
    <StyledTools>
      <Group gap="xs" justify="left" w="100%" style={{ flexWrap: "nowrap" }}>
        <StyledToolElement title="JSON Crack">
          <Flex gap="xs" align="center" justify="center">
            <JSONCrackLogo fontSize="0.8rem" hideLogo />
          </Flex>
        </StyledToolElement>
        <FileMenu />
        <ViewMenu />
        <ToolsMenu />
        {!isEditing ? (
          <StyledToolElement title="Edit JSON" onClick={startEditing}>
            <Flex align="center" gap="6">
              <BiEdit size={16} />
              Edit
            </Flex>
          </StyledToolElement>
        ) : (
          <>
            <StyledToolElement title="Save changes" onClick={save}>
              <Flex align="center" gap="6">
                <BiSave size={16} />
                Save
              </Flex>
            </StyledToolElement>
            <StyledToolElement title="Cancel editing" onClick={cancel}>
              <Flex align="center" gap="6">
                <BiX size={16} />
                Cancel
              </Flex>
            </StyledToolElement>
          </>
        )}
      </Group>
      <Group gap="xs" justify="right" w="100%" style={{ flexWrap: "nowrap" }}>
        <Link href="https://github.com/AykutSarac/jsoncrack.com" rel="noopener" target="_blank">
          <StyledToolElement title="GitHub">
            <FaGithub size="18" />
          </StyledToolElement>
        </Link>
        <StyledToolElement title="Fullscreen" onClick={fullscreenBrowser}>
          <AiOutlineFullscreen size="18" />
        </StyledToolElement>
      </Group>
      <EditorModal />
    </StyledTools>
  );
};
