import React from "react";
import { Modal, Textarea, Button, Group } from "@mantine/core";
import useEditor from "../../store/useEditor";

const EditorModal = () => {
  const isEditing = useEditor(state => state.isEditing);
  const draft = useEditor(state => state.draft);
  const setDraft = useEditor(state => state.setDraft);
  const save = useEditor(state => state.save);
  const cancel = useEditor(state => state.cancel);

  return (
    <Modal opened={isEditing} onClose={cancel} title="Edit JSON" size="xl" centered>
      <Textarea
        value={draft}
        onChange={e => setDraft(e.currentTarget.value)}
        minRows={12}
        autosize
        placeholder="Edit JSON here..."
        styles={{
          input: { fontFamily: "monospace", fontSize: 13 },
        }}
      />
      <Group position="right" mt="md">
        <Button variant="default" onClick={cancel}>
          Cancel
        </Button>
        <Button onClick={save}>Save</Button>
      </Group>
    </Modal>
  );
};

export default EditorModal;