import React from "react";
import styled from "styled-components";
import { createPortal } from "react-dom";
import { setJsonValue } from "./editHelpers";
import { setOverlayOpener } from "./overlayService";

const Container = styled.div`
  position: fixed;
  z-index: 9999;
`;

const Input = styled.input`
  font-family: monospace;
  font-size: 13px;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid ${({ theme }) => theme.BACKGROUND_MODIFIER_ACCENT};
`;

const TextArea = styled.textarea`
  font-family: monospace;
  font-size: 13px;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid ${({ theme }) => theme.BACKGROUND_MODIFIER_ACCENT};
  min-width: 320px;
  min-height: 120px;
  resize: vertical;
`;

export const OverlayEditor = () => {
  const [open, setOpen] = React.useState(false);
  const [left, setLeft] = React.useState(0);
  const [top, setTop] = React.useState(0);
  const [value, setValue] = React.useState("");
  const [type, setType] = React.useState<string | undefined>(undefined);
  const [path, setPath] = React.useState<any>(undefined);
  const [nodeId, setNodeId] = React.useState<string | undefined>(undefined);
  const [propKey, setPropKey] = React.useState<string | null>(null);

  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setOverlayOpener(({ rect, value, type, path, nodeId, propKey }) => {
      setLeft(rect.left + window.scrollX);
      setTop(rect.top + window.scrollY);
      setValue(String(value ?? ""));
      setType(type);
      setPath(path);
      setNodeId(nodeId);
      setPropKey(propKey ?? null);
      setOpen(true);
      setTimeout(() => inputRef.current?.focus(), 50);
    });
  }, []);

  if (!open) return null;

  const isBig = type === "object" || type === "array" || value.indexOf("\n") !== -1;

  return createPortal(
    <Container style={{ left, top }}>
      {isBig ? (
        <TextArea
          ref={el => {
            inputRef.current = el as any;
          }}
          value={value}
          onChange={e => setValue(e.target.value)}
        />
      ) : (
        <Input
          ref={el => {
            inputRef.current = el as any;
          }}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") {
              setJsonValue(path, propKey, value, type);
              setOpen(false);
            }
            if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      )}
      <div>
        <button
          onClick={() => {
            setJsonValue(path, propKey, value, type);
            setOpen(false);
          }}
        >
          Save
        </button>
        <button onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </Container>,
    document.body
  );
};

export default OverlayEditor;
