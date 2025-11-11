# JSON Node Editor - Visual Reference & Diagrams

## UI Layout Diagrams

### View Mode
```
┌─────────────────────────────────────────────┐
│  NodeModal - Node Details          [X Close] │
├─────────────────────────────────────────────┤
│                                             │
│  Content                                    │
│  ┌──────────────────────────────────────┐   │
│  │ {                                    │   │
│  │   "name": "Apple",                   │   │
│  │   "color": "#FF0000"                 │   │
│  │ }                    [Copy to Clip]   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  JSON Path                                  │
│  ┌──────────────────────────────────────┐   │
│  │ $["fruits"][0]      [Copy to Clip]   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  ┌──────────────────────────────────────┐   │
│  │                              [Edit] │ │   │
│  └──────────────────────────────────────┘   │
│                                             │
└─────────────────────────────────────────────┘
```

### Edit Mode
```
┌─────────────────────────────────────────────┐
│  NodeModal - Edit Node             [X Close] │
├─────────────────────────────────────────────┤
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │ ⚠ Error                             │   │
│  │ Error message if validation fails   │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  name                                       │
│  ┌──────────────────────────────────────┐   │
│  │ Apple                             │   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  color                                      │
│  ┌──────────────────────────────────────┐   │
│  │ #FF0000                           │   │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  ┌──────────────────────────────────────┐   │
│  │           [Cancel]  [Save]           │   │
│  └──────────────────────────────────────┘   │
│                                             │
└─────────────────────────────────────────────┘
```

## Component State Machine

```
                    ┌─────────────┐
                    │   Closed    │
                    └──────┬──────┘
                           │
                      opened={true}
                           │
                           ▼
                    ┌─────────────┐
                    │   Opened    │
                    │ View Mode   │
                    └──────┬──────┘
                           │
                      Click Edit
                           │
                           ▼
                    ┌─────────────────────┐
                    │   Edit Mode         │
                    │ isEditing = true    │
                    │ editValues set      │
                    └──────┬──────┬───────┘
                           │      │
                      Click │      │ Click
                      Save  │      │ Cancel
                           │      │
                    ┌──────┴─┐    └──────┬─────┐
                    │ Update │          │Reset│
                    │ JSON   │     editValues  │
                    └────┬───┘          │     │
                         │             │     │
                         │  ┌──────────┘     │
                         │  │                │
                         ▼  ▼                │
                    ┌─────────────┐      ┌───┴────┐
                    │View Mode    │◄─────┤ Reset  │
                    │ Updated     │      │ State  │
                    └─────────────┘      └────────┘
                         │
                    onClose() or Click X
                         │
                         ▼
                    ┌─────────────┐
                    │   Closed    │
                    └─────────────┘
```

## Data Flow Diagram

```
┌──────────────────┐
│   User clicks    │
│    graph node    │
└────────┬─────────┘
         │
         ▼
┌──────────────────────────────┐
│  handleNodeClick()           │
│  setSelectedNode(nodeData)   │
└────────┬─────────────────────┘
         │
         ▼
┌──────────────────────────────┐
│  NodeModal opens             │
│  nodeData = useGraph state   │
└────────┬─────────────────────┘
         │
         ├─ View Mode ──┐
         │              │
         ▼              ▼
    ┌──────────┐   ┌──────────────────────┐
    │Display   │   │ User Clicks Edit     │
    │content   │   └────────┬─────────────┘
    │& path    │            │
    └──────────┘            ▼
                    ┌─────────────────────┐
                    │  Enter Edit Mode    │
                    │  setIsEditing(true) │
                    │  Parse node data    │
                    └────────┬────────────┘
                             │
                    ┌────────┴─────────┐
                    │                  │
                    ▼                  ▼
            ┌──────────────┐    ┌───────────────┐
            │ User modifies│    │  Click Cancel │
            │ field values │    │  handleCancel │
            │handleFieldCh │    │ Reset state   │
            │ange updates  │    │ Exit edit     │
            │ editValues   │    └───────────────┘
            └──────┬───────┘
                   │
                   ▼
        ┌─────────────────────┐
        │  User clicks Save   │
        │  handleSave()       │
        └────────┬────────────┘
                 │
                 ▼
        ┌─────────────────────────────┐
        │ Parse JSON from useJson     │
        │ Navigate to path            │
        │ Update target node props    │
        │ Stringify updated JSON      │
        └────────┬────────────────────┘
                 │
                 ├─────────────┬──────────────┐
                 │             │              │
                 ▼             ▼              ▼
        ┌──────────────┐ ┌──────────┐ ┌──────────────┐
        │ useJson.     │ │useFile.  │ │ Trigger      │
        │setJson()     │ │setContents│ │ Graph Regen  │
        └──────────────┘ └──────────┘ └──────────────┘
                 │
                 ▼
        ┌─────────────────────────────┐
        │ Graph updates visually      │
        │ Editor updates left panel   │
        │ Modal exits edit mode       │
        │ Show success (optional)     │
        └─────────────────────────────┘
```

## Component Integration Diagram

```
┌─────────────────────────────────────────────────────────┐
│                  JSON Editor Application                 │
│                                                          │
│  ┌──────────────────┐         ┌───────────────────────┐  │
│  │  Text Editor     │         │  Graph Visualization  │  │
│  │  (Left Pane)     │         │  (Right Pane)         │  │
│  │                  │         │                       │  │
│  │ Monaco Editor    │         │ reaflow Canvas        │  │
│  │ displays JSON    │         │ shows nodes/edges     │  │
│  │ (updated on save)│         │ (updates on save)     │  │
│  └────────┬─────────┘         │                       │  │
│           │                   │  ┌─────────────────┐  │  │
│           │                   │  │ Click Node      │  │  │
│           │                   │  │ Opens Modal     │  │  │
│           │                   │  └────────┬────────┘  │  │
│           │                   └──────────┬────────────┘  │
│           │                              │               │
│           └──────────────────┬───────────┘               │
│                              │                           │
│                              ▼                           │
│                    ┌──────────────────────┐              │
│                    │  NodeModal Component │              │
│                    │                      │              │
│                    │  ┌────────────────┐  │              │
│                    │  │ View Mode      │  │              │
│                    │  │ Show Content   │  │              │
│                    │  │ Show JSON Path │  │              │
│                    │  │ [Edit] Button  │  │              │
│                    │  └────────────────┘  │              │
│                    │         │             │              │
│                    │         ▼             │              │
│                    │  ┌────────────────┐  │              │
│                    │  │ Edit Mode      │  │              │
│                    │  │ TextInputs     │  │              │
│                    │  │ [Save][Cancel] │  │              │
│                    │  └────────────────┘  │              │
│                    │         │             │              │
│                    │         ▼             │              │
│                    │  ┌────────────────┐  │              │
│                    │  │ Update Stores  │  │              │
│                    │  │ setJson()      │  │              │
│                    │  │ setContents()  │  │              │
│                    │  └────────────────┘  │              │
│                    └──────────────────────┘              │
│                              │                           │
│                              ▼                           │
│         ┌────────────────────────────────────┐           │
│         │      Store Updates                 │           │
│         │                                    │           │
│         │  useJson: json state               │           │
│         │  useFile: contents state           │           │
│         │  useGraph: nodes/edges state       │           │
│         └────────────┬──────────────┬────────┘           │
│                      │              │                    │
│          ┌───────────┘              └─────────────┐      │
│          │                                        │      │
│          ▼                                        ▼      │
│  ┌──────────────────┐                  ┌────────────────┐ │
│  │ Text Editor      │                  │ Graph Regen    │ │
│  │ Updates with     │                  │ Updates nodes  │ │
│  │ new JSON         │                  │ Re-renders     │ │
│  └──────────────────┘                  └────────────────┘ │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

## Data Structure Diagrams

### Before Edit
```
JSON String (in useJson store)
↓
{
  "fruits": [
    {
      "name": "Apple",
      "color": "#FF0000",
      "details": { "type": "Pome", "season": "Fall" }
    },
    ...
  ]
}

NodeData (selected in useGraph)
↓
{
  id: "node-1",
  text: [
    { key: "name", value: "Apple", type: "string" },
    { key: "color", value: "#FF0000", type: "string" },
    { key: "details", type: "object" }
  ],
  path: ["fruits", 0]
}
```

### During Edit
```
editValues (local state)
↓
{
  "name": "Granny Smith",
  "color": "#00FF00"
}

Original nodeData remains unchanged in useGraph
```

### After Save
```
Updated JSON String
↓
{
  "fruits": [
    {
      "name": "Granny Smith",
      "color": "#00FF00",
      "details": { "type": "Pome", "season": "Fall" }
    },
    ...
  ]
}

Updated NodeData (will be regenerated when graph updates)
```

## Error Handling Flow

```
User clicks Save
        ↓
Attempt JSON.parse()
        ├─ FAIL → Set error: "Invalid JSON"
        │
Navigate to path
        ├─ FAIL → Set error: "Path no longer exists"
        │
Update values
        ├─ FAIL → Set error: "Update failed"
        │
Stringify JSON
        ├─ FAIL → Set error: "Invalid data type"
        │
Update stores
        ├─ SUCCESS → Clear error, exit edit, show success
        │
All errors display in Alert component
```

## Styling Architecture

```
NodeModal (Mantine Modal)
│
├─ Stack (Main container)
│  │
│  ├─ Flex (Header with title + close button)
│  │
│  ├─ Alert (Error display, conditional)
│  │  └─ MdError icon
│  │
│  └─ Stack (Content - changes based on mode)
│     │
│     ├─ View Mode:
│     │  ├─ Stack (Content section)
│     │  │  ├─ Text (Label)
│     │  │  └─ ScrollArea + CodeHighlight
│     │  │
│     │  ├─ Stack (JSON Path section)
│     │  │  ├─ Text (Label)
│     │  │  └─ ScrollArea + CodeHighlight
│     │  │
│     │  └─ Group (Right-aligned)
│     │     └─ Edit Button
│     │
│     └─ Edit Mode:
│        ├─ StyledFieldContainer (for each field)
│        │  ├─ label
│        │  └─ TextInput
│        │
│        └─ Group (Right-aligned)
│           ├─ Cancel Button
│           └─ Save Button
```

## Component Props & State

### NodeModal Props
```typescript
{
  opened: boolean      // Controls visibility
  onClose: () => void  // Called when modal closes
}
```

### NodeModal Internal State
```typescript
{
  isEditing: boolean                    // Edit mode flag
  editValues: Record<string, string>    // Editable field values
  error: string | null                  // Error message
}
```

### Connected Store State
```typescript
// From useGraph
nodeData: NodeData | null

// From useJson
json: string

// From useFile
contents: string
```

## Key Algorithm: updateJsonAtPath

```
Input: jsonString, path[], newValue
│
├─ Parse JSON string to object
│  ├─ If parse fails: return null
│  │
│  └─ If path is empty: return JSON.stringify(newValue)
│
├─ Navigate through path array
│  ├─ For each key in path[0..n-2]:
│  │  ├─ Check if key exists in current object
│  │  ├─ If not: return null (path invalid)
│  │  └─ Move to current[key]
│  │
│  └─ After loop: current points to parent object
│
├─ Update target property
│  └─ current[path[n-1]] = newValue
│
└─ Return JSON.stringify(updatedObject)
```

---

This visual reference should help understand how the editing system works at a glance!
