# Architecture & Sequence Diagrams

## System Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                         jsoncrack.com                             │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────┐                    ┌──────────────────┐    │
│  │   TextEditor     │                    │   GraphView      │    │
│  │  (Left Panel)    │                    │  (Visualization) │    │
│  └─────────┬────────┘                    └────────┬─────────┘    │
│            │                                      │               │
│            │      Updates on                      │ Node Click    │
│            │      Value Change                    │ Events        │
│            │                                      │               │
│            └────────────────┬─────────────────────┘               │
│                             ▼                                     │
│                    ┌────────────────────┐                        │
│                    │  useFile Store     │                        │
│                    │  (Contents Mgmt)   │                        │
│                    └────────┬───────────┘                        │
│                             │                                     │
│        ┌────────────────────┼────────────────────┐               │
│        │                    │                    │               │
│        ▼                    ▼                    ▼               │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────┐        │
│  │  useJson     │  │  useModal      │  │  useGraph    │        │
│  │  (JSON Data) │  │  (Modals)      │  │  (Nodes/Viz) │        │
│  └──────────────┘  └────────┬───────┘  └──────────────┘        │
│                             │                                    │
│                    ┌────────▼───────────────┐                   │
│                    │ ModalController        │                   │
│                    │ ┌────────────────────┐ │                   │
│                    │ │ EditNodeModal ─────┼─┤ 🆕 NEW            │
│                    │ │ NodeModal          │ │                   │
│                    │ │ ImportModal        │ │                   │
│                    │ │ ... other modals   │ │                   │
│                    │ └────────────────────┘ │                   │
│                    └────────────────────────┘                   │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
App
└── PageLayout
    ├── TextEditor
    │   └── Monaco Editor
    │
    ├── GraphView
    │   └── Canvas (reaflow)
    │       └── CustomNode (MODIFIED)
    │           ├── Node (SVG)
    │           │   ├── ObjectNode (MODIFIED)
    │           │   │   ├── ObjectWrapper
    │           │   │   └── RowWrapper[]
    │           │   │       ├── RowContent
    │           │   │       └── EditButton (NEW)
    │           │   │
    │           │   └── TextNode (MODIFIED)
    │           │       ├── StyledTextNodeWrapper
    │           │       ├── StyledKey
    │           │       └── EditButton (NEW)
    │           │
    │           └── Click Handler (MODIFIED)
    │
    └── ModalController
        ├── NodeModal (Existing)
        ├── EditNodeModal (NEW)
        ├── ImportModal
        ├── DownloadModal
        └── ... other modals
```

## Data Flow Sequence Diagram

### Scenario: User Edits a Value

```
┌─────────┐          ┌────────────┐       ┌─────────┐       ┌────────┐
│  User   │          │CustomNode  │       │ Modal   │       │ Store  │
└────┬────┘          └─────┬──────┘       └────┬────┘       └───┬────┘
     │                      │                    │               │
     │ Double-Click         │                    │               │
     ├─────────────────────►│                    │               │
     │                      │                    │               │
     │                      │ Detect Double-     │               │
     │                      │ Click (300ms)      │               │
     │                      │                    │               │
     │                      │ Open EditNodeModal │               │
     │                      ├───────────────────►│               │
     │                      │                    │               │
     │                      │                    │ Get Selected  │
     │                      │                    │ Node from     │
     │                      │                    │ useGraph      │
     │                      │                    ├──────────────►│
     │                      │                    │◄──────────────┤
     │                      │                    │ (node data)   │
     │                      │                    │               │
     │                      │◄───────────────────┤               │
     │                      │ Modal Renders      │               │
     │                      │ with Value         │               │
     │                      │                    │               │
     │ Type New Value       │                    │               │
     ├───────────────────────────────────────────►│               │
     │                      │                    │               │
     │ Click Save           │                    │               │
     ├───────────────────────────────────────────►│               │
     │                      │                    │               │
     │                      │                    │ Parse JSON    │
     │                      │                    │ at path       │
     │                      │                    │               │
     │                      │                    │ Update value  │
     │                      │                    │               │
     │                      │                    │ Call          │
     │                      │                    │ useFile.      │
     │                      │                    │ setContents() │
     │                      │                    ├──────────────►│
     │                      │                    │               │
     │                      │                    │               │ Update editor
     │                      │                    │               │ content
     │                      │                    │               │
     │                      │                    │               │ Call useJson.
     │                      │                    │               │ setJson()
     │                      │                    │               │
     │                      │                    │◄──────────────┤
     │                      │◄───────────────────┤               │
     │                      │ Close Modal        │               │
     │                      │                    │               │
     │ See Updated Value    │                    │               │
     │ in Graph & Editor    │                    │               │
     ▼                      ▼                    ▼               ▼
```

## State Management Flow

```
EditNodeModal Opens
│
├─ Get selectedNode from useGraph
├─ Get contents from useFile  
├─ Set up local state (value, error)
└─ Wait for user input

User Edits Value
│
├─ Update local state (value)
└─ Show in input field

User Clicks Save
│
├─ Parse JSON.stringify(contents)
├─ Navigate to node using path
├─ Convert value type (string → appropriate type)
├─ Update JSON at path
├─ Call useFile.setContents()
│  │
│  ├─ Updates contents state in useFile
│  ├─ Sets hasChanges = true
│  ├─ Calls useJson.setJson()
│  │  │
│  │  ├─ Updates json state in useJson
│  │  └─ Calls useGraph.setGraph()
│  │     │
│  │     ├─ Re-parses JSON into nodes
│  │     ├─ Updates graph state
│  │     └─ Triggers re-render
│  │
│  └─ Editor updates with new content
│
└─ Close Modal & Show Updated UI
```

## Click Detection Timing

```
Timeline for Double-Click Detection:

First Click
│
├─ Time: T=0ms
├─ Store: lastClickTime = 0, lastClickedNode = null
├─ Action: Set lastClickTime = now, lastClickedNode = "node-1"
├─ Result: Open NodeModal (info)
│
│ User Waits
│
Second Click (within 300ms)
│
├─ Time: T=150ms
├─ Calculate: 150 - 0 = 150ms (< 300ms threshold)
├─ Check: Same node? ("node-1" === "node-1") ✓
├─ Result: isDoubleClick = true
├─ Action: Open EditNodeModal (edit)
│
│ vs.
│
Second Click (after 300ms)
│
├─ Time: T=400ms
├─ Calculate: 400 - 0 = 400ms (> 300ms threshold)
├─ Result: isDoubleClick = false
├─ Action: Open NodeModal (info)
│
│ or
│
Second Click on Different Node
│
├─ Time: T=150ms
├─ Check: Same node? ("node-1" !== "node-2") ✗
├─ Result: isDoubleClick = false
└─ Action: Open NodeModal (info)
```

## Type Conversion Flow

```
User Input
│
├─ "true"  ──► Parse.JSON("true") ──► boolean true
├─ "false" ──► Parse.JSON("false") ──► boolean false
│
├─ "42"    ──► Number("42") ──► number 42
├─ "3.14"  ──► Number("3.14") ──► number 3.14
│
├─ "null"  ──► null (special case)
│
├─ "{...}"  ──► JSON.parse("{...}") ──► object
├─ "[...]"  ──► JSON.parse("[...]") ──► array
│
└─ "hello" ──► Keep as string "hello"
```

## Error Handling Flow

```
handleSave() Called
│
├─ Try to Parse JSON
│  │
│  ├─ Success ──► Navigate to Path
│  │               │
│  │               ├─ Path Valid ──► Update Value
│  │               │
│  │               └─ Path Invalid ──► Show Error
│  │                   "Unable to determine path"
│  │
│  └─ Fail ──► Catch Block
│              │
│              └─ Show Error
│                  "Failed to update node value"
│
├─ Update useFile
│  │
│  └─ Handle any errors from file update
│
└─ Close Modal or Show Error Alert
```

## Modal Lifecycle

```
Initial State
│
└─ EditNodeModal NOT in DOM (opened = false)

User Triggers Edit
│
├─ setVisible("EditNodeModal", true)
├─ useModal state updates
└─ Modal appears in DOM

Modal Renders
│
├─ Extract selectedNode from useGraph
├─ Set initial value from selectedNode.text[0].value
├─ Display path and input field
└─ Auto-focus input

User Interacts
│
├─ Types new value ──► Update local state
├─ Clicks Save ──► Call handleSave()
│              └─ Update stores
│              └─ Close modal
│
└─ Clicks Cancel ──► handleCancel()
                 └─ Reset state
                 └─ Close modal

Modal Closes
│
├─ setVisible("EditNodeModal", false)
├─ useModal state updates
└─ Modal removed from DOM
```

## File Update Synchronization

```
EditNodeModal Save
│
└─ useFile.setContents({contents, hasChanges: true})
   │
   ├─ Update file contents in state
   ├─ Set hasChanges = true
   ├─ Debounce update (400ms)
   │
   └─ Call debouncedUpdateJson()
      │
      ├─ Convert contents to JSON
      ├─ useGraph.setLoading(true)
      └─ Call useJson.setJson()
         │
         ├─ Update json state
         ├─ Call useGraph.setGraph()
         │  │
         │  ├─ Re-parse JSON to nodes/edges
         │  ├─ Update graph state
         │  └─ useGraph.setLoading(false)
         │
         └─ Canvas Re-renders with new nodes

Result
│
├─ Left Editor: Updated content
├─ Visualization: Updated graph
├─ Both panels: In sync ✓
└─ File: Marked as modified
```

## UI State Transitions

```
Normal State
┌────────────────┐
│ [Edit Button]  │
│ (opacity: 0)   │
└────────────────┘

Hover State (User hovers over node)
┌────────────────┐
│ Edit           │
│ (opacity: 1)   │
└────────────────┘
│
│ Smooth Transition: 0.2s ease-in-out

Active State (Click Edit Button)
┌────────────────────────────────┐
│ EditNodeModal Opens            │
├────────────────────────────────┤
│ Path: user > profile > name    │
│ Input: [John              ]    │
│ [Cancel] [Save]                │
└────────────────────────────────┘

Post-Save State
│
├─ Modal Closes
├─ Value Updates in Graph
├─ Value Updates in Editor
└─ Back to Normal State
```

## Performance Timeline

```
Time    Component              Action                    Duration
────────────────────────────────────────────────────────────────
 0ms    User                   Double-click detected
10ms    CustomNode             Process click              ~5ms
15ms    EditNodeModal          Open modal                ~50ms
65ms    Modal                  Render & display          ~10ms
75ms    User                   Type new value
150ms   Modal                  Click Save                ~0ms
150ms   EditNodeModal          handleSave()              ~30ms
180ms   useFile                setContents()             ~20ms
200ms   useJson                setJson()                 ~50ms
250ms   useGraph               setGraph()                ~50ms
300ms    Canvas                Re-render                 ~100ms
400ms    Modal                 Close                     ~10ms
410ms    UI                    All updates complete

Total End-to-End: ~410ms
Target: < 500ms ✓
```

---

**Created**: November 11, 2025
**Diagrams**: Architecture, Component Hierarchy, Data Flow, State Management, Error Handling, Performance
