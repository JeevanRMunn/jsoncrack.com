import React, { useState, useEffect } from "react";

type Props = {
  open: boolean;
  initialValue: any;
  onSave: (value: any) => void;
  onCancel: () => void;
};

export default function NodeEditDialog({ open, initialValue, onSave, onCancel }: Props) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (open) {
      if (typeof initialValue === "object") {
        setText(JSON.stringify(initialValue, null, 2));
      } else {
        setText(String(initialValue ?? ""));
      }
    }
  }, [open, initialValue]);

  if (!open) return null;

  const handleSave = () => {
    let parsed: any = text;
    try {
      const sanitized = text.trim().replace(/^\uFEFF/, "");
      parsed = JSON.parse(sanitized);
    } catch {
      parsed = text.trim();
    }
    onSave(parsed);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          background: "white",
          padding: 20,
          borderRadius: 10,
          width: 500,
          boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
        }}
      >
        <h3 style={{ marginBottom: 10, color: "#555" }}>Edit Node</h3>
        <textarea
          style={{
            width: "100%",
            height: 220,
            fontFamily: "monospace",
            fontSize: 14,
            border: "1px solid #ccc",
            borderRadius: 6,
            padding: 8,
            resize: "none",
          }}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div style={{ marginTop: 12, textAlign: "right" }}>
          <button
            onClick={onCancel}
            style={{
              marginRight: 10,
              background: "#eee",
              border: "none",
              padding: "6px 12px",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            style={{
              background: "#007bff",
              color: "white",
              border: "none",
              padding: "6px 12px",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
