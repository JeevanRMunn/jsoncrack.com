# JSON Node Editing Feature

## Overview
This feature allows users to edit JSON objects directly from the live editor graph visualization. When clicking on a node in the graph, a modal will appear with options to view, edit, save, or cancel changes to that node's data.

## Features Implemented

### 1. **Edit Button**
- ✅ Appears in the Node Modal UI
- Located in the bottom-right corner of the content section
- When clicked, switches the view from read-only code display to an editable textarea

### 2. **Save Button**
- ✅ Appears in the Node Modal UI when in edit mode
- Validates the edited JSON before saving
- Updates both:
  - The graph visualization (node updates immediately)
  - The JSON text editor on the left side of the UI
- Shows success toast notification when save is successful
- Shows error toast if JSON is invalid

### 3. **Cancel Button**
- ✅ Appears in the Node Modal UI when in edit mode
- Discards any changes made during editing
- Reverts the textarea content back to the original node data
- Returns to read-only view mode

## How It Works

### User Flow
1. **View a Node**: Click on any node in the graph visualization
2. **Open Edit Mode**: Click the "Edit" button in the modal
3. **Make Changes**: Edit the JSON content in the textarea
4. **Save or Cancel**:
   - Click "Save" to apply changes (validates JSON format first)
   - Click "Cancel" to discard changes and return to view mode

### Technical Implementation

#### Files Modified

1. **`src/features/modals/NodeModal/index.tsx`**
   - Added state management for edit mode (`isEditing`)
   - Added state for edited content (`editedContent`)
   - Implemented three handler functions:
     - `handleEdit()`: Switches to edit mode
     - `handleCancel()`: Reverts changes and exits edit mode
     - `handleSave()`: Validates and saves changes to JSON
   - Added UI components:
     - `Textarea` for editing mode
     - `Button` components for Edit, Save, and Cancel actions
   - Integrated `react-hot-toast` for user feedback

2. **`src/store/useJson.ts`**
   - Modified `setJson()` function to accept optional `updateEditor` parameter
   - When `updateEditor` is true, updates the text editor content
   - Uses dynamic import to avoid circular dependencies with `useFile`

#### Key Functions

**`updateJsonAtPath()`**
```typescript
const updateJsonAtPath = (jsonStr: string, path: NodeData["path"], newValue: any) => {
  // Parses JSON string
  // Navigates to the specific path in the JSON tree
  // Updates the value at that path
  // Handles object merging for nested objects
  // Returns the updated JSON string
}
```

**`handleSave()`**
```typescript
const handleSave = () => {
  // 1. Validates edited JSON
  // 2. Gets current JSON from store
  // 3. Updates JSON at node's path
  // 4. Updates both graph and text editor
  // 5. Shows success/error feedback
}
```

## Usage Example

### Before Editing
```json
{
  "user": {
    "name": "John",
    "age": 30
  }
}
```

### Steps:
1. Click on the `user` object node in the graph
2. Click "Edit" button
3. Modify the content:
```json
{
  "name": "Jane",
  "age": 25,
  "email": "jane@example.com"
}
```
4. Click "Save"

### After Editing
```json
{
  "user": {
    "name": "Jane",
    "age": 25,
    "email": "jane@example.com"
  }
}
```

Both the graph visualization and the text editor on the left will update immediately.

## Edge Cases Handled

1. **Invalid JSON**: Shows error toast and doesn't save
2. **Root Level Updates**: Can update root-level values
3. **Nested Objects**: Properly merges nested object properties
4. **Arrays**: Can update individual array items
5. **Primitive Values**: Can update strings, numbers, booleans, null

## UI/UX Considerations

- **Button Placement**: Edit button appears when viewing, Save/Cancel appear when editing
- **Visual Feedback**: Uses toast notifications for success/error states
- **Validation**: JSON is validated before saving to prevent malformed data
- **Monospace Font**: Textarea uses monospace font for better JSON readability
- **Responsive Design**: Modal adapts to content size with min/max width constraints

## Testing the Feature

1. Start the development server:
   ```bash
   npm run dev
   ```

2. Navigate to `http://localhost:3000/editor`

3. Load or paste JSON data in the left text editor

4. Click on any node in the graph visualization

5. Test the Edit, Save, and Cancel buttons

## Future Enhancements (Optional)

- Add syntax highlighting in edit textarea
- Add JSON schema validation during editing
- Add undo/redo functionality
- Add keyboard shortcuts (Ctrl+S to save, Esc to cancel)
- Add ability to edit array items and nested objects
- Add visual diff showing what changed

## Notes

- Changes are immediately reflected in both the graph and text editor
- The feature uses toast notifications from `react-hot-toast` for user feedback
- The implementation maintains the existing application architecture
- No breaking changes to existing functionality
