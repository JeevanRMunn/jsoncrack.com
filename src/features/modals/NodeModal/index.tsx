import React from "react";
import type { ModalProps } from "@mantine/core";
import { Modal, Stack, Text, ScrollArea, Flex, CloseButton, Button } from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "../../../types/graph";
import useGraph from "../../editor/views/GraphView/stores/useGraph";
import useFile from "../../../store/useFile";

function showForm() {
  const form = document.getElementById("myForm");
  if (form) {
    form.style.display = "block";
  }
  const codeBlock = document.getElementById("codeBlock");
  if (codeBlock) {
    codeBlock.style.display = "none";
  }

  const editButton = document.getElementById("editButton");
  if (editButton) {
    editButton.style.display = "none";
  }

  const saveButton = document.getElementById("saveButton");
  if (saveButton) {
    saveButton.style.display = "block";
  }

  const cancelButton = document.getElementById("cancelButton");
  if (cancelButton) {
    cancelButton.style.display = "block";
  }
}

function update() {
  const input = document.getElementById("input") as HTMLTextAreaElement;

  useFile.getState().updateJsonAtPath(
    useGraph.getState().selectedNode?.path || [],
    JSON.parse(input.value),
    true
  );


  const form = document.getElementById("myForm");
  if (form) {
    form.style.display = "none";
  }
  const codeBlock = document.getElementById("codeBlock");
  if (codeBlock) {
    const inputEl = document.getElementById("input") as HTMLTextAreaElement | null;
    const newCode = inputEl?.value ?? "";

    const codeElement = (codeBlock as HTMLElement).querySelector("code") as HTMLElement | null;
    if (codeElement) {
      // update the <code> text and re-run Prism highlighting if available
      codeElement.textContent = newCode;
      const Prism = (window as any).Prism;
      if (Prism && typeof Prism.highlightElement === "function") {
      Prism.highlightElement(codeElement);
      }
    } else {
      // fallback: set text on the container
      (codeBlock as HTMLElement).textContent = newCode;
    }

    codeBlock.style.display = "block";
  }
  
  const saveButton = document.getElementById("saveButton");
  if (saveButton) {
    saveButton.style.display = "none";
  }

  const cancelButton = document.getElementById("cancelButton");
  if (cancelButton) {
    cancelButton.style.display = "none";
  }

  const editButton = document.getElementById("editButton");
  if (editButton) {
    editButton.style.display = "block";
  }
}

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

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm">
        <Stack gap="xs">
          <Flex justify="space-between" align="center">
            <Text fz="xs" fw={500}>
              Content
            </Text>
            <Flex justify="space-between" align="right">
              <Button id="editButton" size="xs" color="blue" style={{ marginRight: 15 }} onClick={showForm}>
                Edit
              </Button>
              <Button id="saveButton" size="xs" color="green" style={{ marginRight: 15, display: "none" }} onClick={update}>
                Save
              </Button>
              <Button id="cancelButton" size="xs" color="red" style={{ marginRight: 15, display: "none" }} onClick={onClose}>
                Cancel
              </Button>
              <CloseButton onClick={onClose} />
            </Flex>
          </Flex>
          <ScrollArea.Autosize mah={250} maw={600}>
            <form id="myForm" style={{ display: "none", marginBottom: 10 }}>
              <Flex justify="space-between" align="center">
                <textarea
                  id="input"
                  style={{ width: "100%", height: 100, fontFamily: "monospace", fontSize: 12, padding: 10 }}
                  defaultValue={normalizeNodeData(nodeData?.text ?? [])}
                  // Store the value change so it can be saved into the JSON
                  onChange={(e) => {
                    // Handle the textarea value change
                    console.log(e.target.value);
                  }}
                />
              </Flex>
            </form>
            <CodeHighlight
              id="codeBlock"
              code={normalizeNodeData(nodeData?.text ?? [])}
              miw={350}
              maw={600}
              language="json"
              withCopyButton
            />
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
