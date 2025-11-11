# Visual Guide: Node Value Editing Feature

## User Interface Overview

### State 1: Normal Node View
```
┌─────────────────────────────────────┐
│  {3 keys}                           │
│  name: John                         │
│  age: 30                            │
│  email: john@example.com            │
└─────────────────────────────────────┘
```

### State 2: Node on Hover (Edit Buttons Appear)
```
┌─────────────────────────────────────┐
│  {3 keys}                           │
│  name: John              [Edit]     │
│  age: 30                 [Edit]     │
│  email: john@example.com [Edit]     │
└─────────────────────────────────────┘

Note: Edit buttons are blue, appear on hover
```

### State 3: Text Node with Edit Button
```
┌────────────────────┐
│ "John" [Edit]      │
└────────────────────┘
```

### State 4: Edit Modal Opens (Double-Click or Edit Button Click)
```
╔════════════════════════════════════════╗
║         Edit Node Value                ║
╠════════════════════════════════════════╣
║                                        ║
║ Path: user > profile > name            ║
║                                        ║
║ Value                                  ║
║ ┌──────────────────────────────────┐  ║
║ │ John                             │  ║
║ └──────────────────────────────────┘  ║
║                                        ║
║ Tip: Enter JSON values like           ║
║      true/false/null, numbers,        ║
║      or strings                       ║
║                                        ║
║                  [Cancel]  [Save]      ║
╚════════════════════════════════════════╝
```

### State 5: After Edit (Auto-Update)
```
VISUALIZATION:                EDITOR:
┌──────────────┐             {
│ "Jane" [Edit]│             "user": {
└──────────────┘               "profile": {
                                 "name": "Jane"
                               }
                             }
                           }
                           
(Both update immediately!)
```

## Interaction Flows

### Flow 1: Edit via Double-Click
```
1. User double-clicks node
   ↓
2. Click detection active (300ms window)
3. Same node clicked twice within 300ms
   ↓
4. EditNodeModal opens
   ↓
5. User modifies value
   ↓
6. Clicks Save
   ↓
7. Value updates everywhere
```

### Flow 2: Edit via Edit Button
```
1. User hovers over node
   ↓
2. Edit button appears (opacity: 0 → 1)
   ↓
3. User clicks Edit button
   ↓
4. EditNodeModal opens
   ↓
5. User modifies value
   ↓
6. Clicks Save
   ↓
7. Value updates everywhere
```

### Flow 3: Info Modal (Single Click)
```
1. User single-clicks node
   ↓
2. Click time stored
   ↓
3. No second click within 300ms
   ↓
4. NodeModal opens (read-only info)
   ↓
5. Shows value and JSON path
```

## Component Hierarchy

```
GraphView
├── Canvas
│   └── CustomNode (MODIFIED)
│       ├── CustomNodeWrapper
│       │   └── Node (SVG)
│       │       ├── ObjectNode (MODIFIED)
│       │       │   ├── ObjectWrapper
│       │       │   └── RowWrapper[] (MODIFIED)
│       │       │       ├── RowContent
│       │       │       └── EditButton (NEW)
│       │       │
│       │       └── TextNode (MODIFIED)
│       │           ├── StyledTextNodeWrapper
│       │           ├── StyledKey
│       │           └── EditButton (NEW)
│       │
ModalController
├── NodeModal (existing - info view)
└── EditNodeModal (NEW - edit view)
```

## Button Styling Details

### Edit Button Appearance
```css
Background Color:     #3B82F6 (Blue)
Hover Color:          #2563EB (Darker Blue)
Text Color:           White
Padding:              2px 8px
Border Radius:        3px
Font Size:            11px
Default Opacity:      0 (invisible)
Hover Opacity:        1 (visible)
Transition:           opacity 0.2s ease-in-out

Size: Small, fits naturally in nodes
Position: 
  - TextNode: Right side next to value
  - ObjectNode: Right side of each row
```

## Modal Details

### Edit Modal Components
```
┌─ Header ───────────────────────────────────┐
│ "Edit Node Value"                          │
├────────────────────────────────────────────┤
│                                            │
│ Path Section:                              │
│ └─ "Path: user > profile > name"           │
│                                            │
│ Value Section:                             │
│ ├─ Label: "Value"                          │
│ └─ TextInput: [Current Value         ]     │
│                                            │
│ Help Text:                                 │
│ └─ Tip: Enter JSON values like...          │
│                                            │
│ Error Alert (if validation fails):         │
│ ⚠ [Error message]                          │
│                                            │
│ Footer:                                    │
│ └─ [Cancel] [Save]                         │
└────────────────────────────────────────────┘
```

## State Transitions

### Node Data Flow
```
User Input
   ↓
EditNodeModal captures value
   ↓
handleSave() validates
   ↓
Type conversion (string → appropriate type)
   ↓
JSON parsing at path
   ↓
Value update
   ↓
useFile.setContents() 
   ├─ Updates editor text
   └─ Marks hasChanges = true
   ↓
useJson.setJson()
   ├─ Updates graph store
   └─ Re-renders visualization
   ↓
Modal closes
   ↓
Both panels in sync
```

## Error States

### Invalid JSON Path
```
┌─────────────────────────────────────┐
│  ⚠ Error                            │
│  Unable to determine node path      │
└─────────────────────────────────────┘
```

### Parse Failure
```
User enters: {invalid json}
   ↓
Type conversion fails
   ↓
Keeps as string: "{invalid json}"
   ↓
Updates successfully
```

### Missing Data
```
If selectedNode is null or path undefined:
   ↓
Modal still opens but shows minimal info
   ↓
Error on save
```

## Type Conversion Visual

```
User Types          →  Converted To    →  JSON Result
─────────────────────────────────────────────────────
true                →  boolean true    →  true
false               →  boolean false   →  false
42                  →  number 42       →  42
3.14                →  number 3.14     →  3.14
null                →  null            →  null
{"a":1}             →  object {a:1}    →  {"a":1}
[1,2,3]             →  array [1,2,3]   →  [1,2,3]
hello               →  string "hello"  →  "hello"
"quoted"            →  string quoted   →  "quoted"
```

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Open Edit Modal | Double-click node |
| Focus Input | Tab to field |
| Submit | Enter (in input) or Click Save |
| Cancel | Esc or Click Cancel |
| Move between modals | Click elsewhere |

## Performance Considerations

### Click Detection
- Uses ref-based timing (no re-renders)
- 300ms threshold for double-click
- Minimal overhead

### Modal Rendering
- Modal content renders on-demand
- EditNodeModal only renders when opened
- Efficient re-render with memoization

### JSON Updates
- Direct path navigation (O(n) where n = path length)
- Single JSON.stringify() per update
- Debounced in useFile (400ms)

## Browser Compatibility

✅ Chrome/Chromium (latest)
✅ Firefox (latest)
✅ Safari (latest)
✅ Edge (latest)
⚠️ Mobile browsers (buttons may be hard to click on hover)

## Accessibility Features

### ARIA Attributes
- Modal has proper role and title
- Buttons have titles/labels
- Input has placeholder text

### Keyboard Navigation
- Tab through all interactive elements
- Enter to submit
- Escape to cancel

### Color Contrast
- Blue button: WCAG AA compliant
- Text inputs: Standard Mantine defaults
- Error messages: Red background with contrast

## Customization Options

### Change Button Color
```typescript
// In TextNode.tsx or ObjectNode.tsx
const EditButton = styled.button`
  background: #YOUR_COLOR;
  
  &:hover {
    background: #YOUR_HOVER_COLOR;
  }
`;
```

### Change Modal Size
```typescript
// In EditNodeModal/index.tsx
<Modal
  size="lg"  // Change from "md" to "lg", "xl", etc.
  ...
>
```

### Change Double-Click Threshold
```typescript
// In CustomNode/index.tsx
const isDoubleClick =
  now - lastClickTime.current < 500;  // Change from 300ms
```

### Hide Edit Button in ObjectNode
```typescript
// Remove or comment out in ObjectNode.tsx
{row.type !== "object" && row.type !== "array" && (
  <EditButton>...</EditButton>
)}
```

---

**Created**: November 11, 2025
**Last Updated**: November 11, 2025
