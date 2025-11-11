# Node Value Editing Feature - Implementation Guide

## Overview

This feature allows users to edit JSON node values directly from the visualization panel. Users can now:

- **Edit node values** by double-clicking a node or clicking the "Edit" button
- **See real-time updates** reflected in both the visualization and the editor
- **Save or cancel** edits with full JSON parsing support

## Files Created/Modified

### New Files Created

#### 1. `src/features/modals/EditNodeModal/index.tsx`
**Purpose**: Main modal component for editing node values

**Key Features**:
- Displays the current value of the selected node
- Shows the JSON path for context
- Accepts user input with automatic type conversion
- Supports multiple data types (strings, numbers, booleans, null, JSON objects)
- Error handling and validation
- Save and Cancel buttons

**How It Works**:
```tsx
- Opens when user double-clicks a node or clicks "Edit" button
- Extracts the current value from selectedNode.text[0].value
- Attempts to intelligently parse the new value:
  - "true"/"false" → boolean
  - Numeric strings → number
  - JSON objects/arrays → parsed JSON
  - "null" → null
  - Everything else → string
- Updates JSON using the node's path and triggers file update
```

### Modified Files

#### 1. `src/features/modals/index.ts`
**Change**: Added export for EditNodeModal
```typescript
export { EditNodeModal } from "./EditNodeModal";
```

#### 2. `src/features/editor/views/GraphView/CustomNode/index.tsx`
**Changes**:
- Added double-click detection logic
- Detects rapid clicks (within 300ms) on the same node
- Single click → Opens NodeModal (info view)
- Double click → Opens EditNodeModal (edit view)

**Code**:
```typescript
const lastClickTime = React.useRef(0);
const lastClickedNode = React.useRef<string | null>(null);

const handleNodeClick = React.useCallback(
  (_: React.MouseEvent<SVGGElement, MouseEvent>, data: NodeData) => {
    const now = Date.now();
    const isDoubleClick =
      now - lastClickTime.current < 300 && lastClickedNode.current === data.id;

    if (setSelectedNode) setSelectedNode(data);

    if (isDoubleClick) {
      setVisible("EditNodeModal", true);
    } else {
      setVisible("NodeModal", true);
    }

    lastClickTime.current = now;
    lastClickedNode.current = data.id;
  },
  [setSelectedNode, setVisible]
);
```

#### 3. `src/features/editor/views/GraphView/CustomNode/TextNode.tsx`
**Changes**:
- Added "Edit" button that appears on hover
- Button is invisible by default, becomes visible on node hover
- Clicking button opens EditNodeModal
- Styled with blue background and hover effects

**Key Elements**:
- `EditButton`: Blue button with hover effects
- `StyledTextNodeWrapper`: Updated to show button on hover
- `handleEditClick`: Prevents event propagation and opens edit modal

#### 4. `src/features/editor/views/GraphView/CustomNode/ObjectNode.tsx`
**Changes**:
- Complete redesign with edit functionality
- Added "Edit" button for each scalar property row
- Buttons appear on row hover for better UX
- Improved layout with flex containers

**Key Elements**:
```typescript
- RowWrapper: Flex container for each property row
- RowContent: Main content area with truncation
- EditButton: Individual edit button per row
- ObjectWrapper: Outer container managing all rows
```

## How to Use

### For Users

1. **View Node Info**
   - Single-click on any node to see its content and JSON path

2. **Edit Node Value (Method 1: Double-Click)**
   - Double-click on a node to open the edit modal
   - Enter the new value
   - Click "Save" to apply or "Cancel" to discard

3. **Edit Node Value (Method 2: Edit Button)**
   - Hover over a node to reveal the "Edit" button
   - Click the "Edit" button
   - Enter the new value
   - Click "Save" to apply or "Cancel" to discard

4. **Value Type Support**
   - String: `"hello"` or `hello` (automatic quotes not needed)
   - Number: `42`, `3.14`
   - Boolean: `true`, `false`
   - Null: `null`
   - JSON: `{"key":"value"}`, `[1,2,3]`

### For Developers

#### Integration Points

1. **Modal Activation** (Store: `useModal`)
   - Modal automatically registered in `ModalController`
   - Triggered via: `setVisible("EditNodeModal", true)`

2. **Node Selection** (Store: `useGraph`)
   - `setSelectedNode(nodeData)` - Sets the node to be edited
   - `selectedNode` - Current node being edited

3. **File Updates** (Store: `useFile`)
   - `setContents({contents, hasChanges})` - Updates editor content
   - Automatically syncs with visualization through `useJson`

#### Data Flow

```
User clicks Edit Button
    ↓
EditNodeModal opens with selectedNode data
    ↓
User enters new value
    ↓
handleSave() is called
    ↓
JSON parsed at selectedNode.path
    ↓
useFile.setContents() updates editor
    ↓
useJson.setJson() updates graph/visualization
    ↓
Both panels reflect changes immediately
```

## Technical Details

### Path-Based Updates

The feature uses JSON paths to locate and update values:

```typescript
// Example path: ["user", "profile", "age"]
const path = selectedNode.path;
let current = json;

// Navigate to parent
for (let i = 0; i < path.length - 1; i++) {
  current = current[path[i]];
}

// Update the value
current[path[path.length - 1]] = newValue;
```

### Type Inference

Automatic type conversion logic:
- `"true"` or `"false"` → parsed as boolean
- Numeric strings → parsed as number
- JSON-like strings (starts with `{` or `[`) → parsed as JSON
- `"null"` → parsed as null
- Everything else → kept as string

### Error Handling

- Invalid JSON paths → Shows error alert
- Parse failures → Falls back to string type
- Empty paths → Handled gracefully

## UI/UX Features

### Button Styling
- **Color**: Blue (#3B82F6)
- **Hover**: Darker blue (#2563EB)
- **Visibility**: Invisible by default, appears on hover
- **Animation**: Smooth opacity transition (0.2s)

### Modal Features
- Shows JSON path for context
- Displays helpful tips for value format
- Error messages for invalid updates
- Auto-focuses input field for immediate typing

### Accessibility
- Keyboard navigation support (Tab through fields)
- Semantic HTML structure
- Clear error messages
- Helpful tooltips on buttons

## Future Enhancements

Potential improvements:

1. **Advanced Editing**
   - Rich JSON editor for complex values
   - Array/object modification UI
   - Drag-and-drop reordering

2. **Validation**
   - JSON schema validation
   - Type checking against schema
   - Custom validation rules

3. **History**
   - Undo/Redo functionality
   - Change history timeline
   - Diff view for changes

4. **Bulk Operations**
   - Edit multiple nodes at once
   - Find and replace functionality
   - Template-based updates

## Testing Checklist

- [ ] Single-click node → Opens NodeModal (info)
- [ ] Double-click node → Opens EditNodeModal (edit)
- [ ] Click Edit button → Opens EditNodeModal
- [ ] Edit string value → Updates visualization and editor
- [ ] Edit number value → Type converted correctly
- [ ] Edit boolean value → Type converted correctly
- [ ] Edit to null → Value shows as null
- [ ] Save changes → File marked as hasChanges
- [ ] Cancel edit → Value reverts
- [ ] Invalid JSON in complex value → Shows error
- [ ] Path displays correctly for nested objects
- [ ] Edit buttons appear on hover
- [ ] Edit buttons disappear on hover-out

## Dependencies

- `zustand`: State management (useGraph, useFile, useModal)
- `@mantine/core`: UI components (Modal, TextInput, Button, etc.)
- `react-icons`: Icon library for warning icon
- Existing stores: useGraph, useFile, useModal

## Compatibility

- ✅ Works with nested JSON objects
- ✅ Works with array elements
- ✅ Works with all primitive types
- ✅ Type-safe TypeScript implementation
- ✅ Responsive UI with proper event handling
- ⚠️ Large JSON files may have performance implications (existing limitation)

---

**Created**: November 11, 2025
**Feature**: Inline Node Value Editing
