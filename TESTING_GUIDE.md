# Testing Guide: Node Value Editing Feature

## Setup for Testing

### Prerequisites
- Node.js 18+ installed
- pnpm package manager installed
- Git repository cloned

### Installation
```bash
cd jsoncrack.com
pnpm install
pnpm run dev
```

The app will run at `http://localhost:3000`

## Test Data

### Sample JSON for Testing
```json
{
  "user": {
    "profile": {
      "name": "John Doe",
      "age": 30,
      "email": "john@example.com",
      "active": true
    },
    "settings": {
      "notifications": true,
      "theme": "dark",
      "language": "en"
    }
  },
  "items": [
    {"id": 1, "price": 19.99},
    {"id": 2, "price": 29.99}
  ]
}
```

## Test Cases

### Test 1: Single-Click Node Opens Info Modal ✅
**Steps**:
1. Load the sample JSON
2. Single-click on any node (e.g., the user object node)
3. **Expected**: NodeModal opens with "Content" tab showing the node data
4. **Verify**: 
   - Modal shows JSON Path
   - Modal shows Content in code highlighting
   - Close button works

**Result**: _____ (Pass/Fail)

---

### Test 2: Double-Click Node Opens Edit Modal ✅
**Steps**:
1. Load sample JSON
2. Double-click on a leaf node (e.g., "John Doe" value)
3. **Expected**: EditNodeModal opens
4. **Verify**:
   - Modal title is "Edit Node Value"
   - Current value is populated in input
   - JSON Path is displayed
   - Input field is auto-focused

**Result**: _____ (Pass/Fail)

---

### Test 3: Edit String Value ✅
**Steps**:
1. Double-click on "John Doe" value node
2. Clear input and type "Jane Smith"
3. Click "Save"
4. **Expected**: 
   - Modal closes
   - Value updates in visualization to "Jane Smith"
   - Left editor updates to show new value
5. **Verify**: 
   - File shows as modified (hasChanges = true)
   - Both panels in sync

**Result**: _____ (Pass/Fail)

---

### Test 4: Edit Number Value ✅
**Steps**:
1. Double-click on the age value (30)
2. Change to "35"
3. Click "Save"
4. **Expected**:
   - Value updates to 35 (number type)
   - JSON shows as 35 not "35"
   - Both panels updated

**Result**: _____ (Pass/Fail)

---

### Test 5: Edit Boolean Value ✅
**Steps**:
1. Double-click on "true" (notifications or active)
2. Change to "false"
3. Click "Save"
4. **Expected**:
   - Value updates to false
   - Type correctly converted (not a string)
   - Both panels show boolean

**Result**: _____ (Pass/Fail)

---

### Test 6: Set Value to Null ✅
**Steps**:
1. Double-click on any value
2. Type "null"
3. Click "Save"
4. **Expected**:
   - Value updates to null
   - JSON shows null (not "null")
   - Visualization shows null representation

**Result**: _____ (Pass/Fail)

---

### Test 7: Edit via Edit Button (TextNode) ✅
**Steps**:
1. Hover over a text value node
2. "Edit" button should appear (blue button)
3. Click the "Edit" button
4. **Expected**:
   - EditNodeModal opens
   - Value is pre-populated
   - Rest same as double-click

**Result**: _____ (Pass/Fail)

---

### Test 8: Edit via Edit Button (ObjectNode) ✅
**Steps**:
1. Find an object node with multiple properties
2. Hover over a property row
3. "Edit" button should appear at end of row
4. Click "Edit" button for a property (e.g., "name: John")
5. **Expected**:
   - EditNodeModal opens
   - Current value populated
   - Can edit just that property

**Result**: _____ (Pass/Fail)

---

### Test 9: Cancel Edit Operation ✅
**Steps**:
1. Double-click on a value
2. Change value in input
3. Click "Cancel"
4. **Expected**:
   - Modal closes
   - Value remains unchanged
   - No file changes

**Result**: _____ (Pass/Fail)

---

### Test 10: Edit with JSON Object Value ✅
**Steps**:
1. Create a string field (e.g., "metadata": "test")
2. Double-click on it
3. Type: `{"key":"value"}`
4. Click "Save"
5. **Expected**:
   - Value parsed as JSON object
   - Structure updates correctly
   - Editor shows object structure

**Result**: _____ (Pass/Fail)

---

### Test 11: Edit with JSON Array Value ✅
**Steps**:
1. Create a string field (e.g., "tags": "old")
2. Double-click on it
3. Type: `[1,2,3]`
4. Click "Save"
5. **Expected**:
   - Value parsed as JSON array
   - Array items visible in visualization
   - Editor shows array structure

**Result**: _____ (Pass/Fail)

---

### Test 12: Nested Object Editing ✅
**Steps**:
1. Navigate to nested value (user > profile > email)
2. Double-click on "john@example.com"
3. Change to "jane@example.com"
4. Click "Save"
5. **Expected**:
   - Path correctly shows full path
   - Update applied only to that nested value
   - Full structure preserved

**Result**: _____ (Pass/Fail)

---

### Test 13: Array Element Editing ✅
**Steps**:
1. Find array element (e.g., items[0].price = 19.99)
2. Double-click on price value
3. Change to "24.99"
4. Click "Save"
5. **Expected**:
   - Array element updated
   - Other array elements unchanged
   - Editor shows updated array

**Result**: _____ (Pass/Fail)

---

### Test 14: Edit Button Visibility ✅
**Steps**:
1. Load JSON with mixed node types
2. Hover over text node - Edit button should appear
3. Move away - Edit button should disappear
4. Hover over object node rows - Edit buttons should appear for scalars
5. **Expected**:
   - Buttons visible only on hover
   - Smooth fade in/out
   - No buttons on object/array containers

**Result**: _____ (Pass/Fail)

---

### Test 15: Error Handling - Invalid JSON ✅
**Steps**:
1. Double-click a value
2. Type: `{invalid json without quotes}`
3. Click "Save"
4. **Expected**:
   - Alert appears: "Error - Failed to update node value"
   - Modal stays open
   - Can correct and retry

**Result**: _____ (Pass/Fail)

---

### Test 16: Input Focus and Keyboard ✅
**Steps**:
1. Double-click to open EditNodeModal
2. **Expected**: Input field auto-focused (cursor visible)
3. Type without clicking input first
4. Press Tab to focus buttons
5. **Expected**: Tab navigation works

**Result**: _____ (Pass/Fail)

---

### Test 17: Modal Display ✅
**Steps**:
1. Open EditNodeModal
2. **Verify**:
   - Modal centered on screen
   - Cannot click outside modal
   - Close button (×) visible
   - All text readable
   - Input properly sized

**Result**: _____ (Pass/Fail)

---

### Test 18: Large JSON File ✅
**Steps**:
1. Load a large JSON file (100+ nodes)
2. Edit a value near the start
3. Edit a value near the end
4. **Expected**:
   - Both edits work correctly
   - No performance issues
   - Updates complete within 1 second

**Result**: _____ (Pass/Fail)

---

### Test 19: Multiple Rapid Edits ✅
**Steps**:
1. Edit a value
2. Before animation completes, click same node twice again
3. Edit another value
4. Repeat 5 times
5. **Expected**:
   - All edits apply correctly
   - No lost data
   - No UI glitches

**Result**: _____ (Pass/Fail)

---

### Test 20: Type Conversion Examples ✅
**Steps**: For each conversion below, verify it works:

| Original | Edit To | Expected Type | Result |
|----------|---------|----------------|--------|
| "text" | "true" | boolean | ✅/❌ |
| "5" | "false" | boolean | ✅/❌ |
| "hello" | "42" | number | ✅/❌ |
| "10" | "3.14" | number | ✅/❌ |
| "null" | "0" | number | ✅/❌ |
| "test" | "null" | null | ✅/❌ |
| "[]" | '{"a":1}' | object | ✅/❌ |
| "{}" | '[1,2,3]' | array | ✅/❌ |

**Result**: _____ (Pass/Fail)

---

### Test 21: Path Display ✅
**Steps**:
1. Edit various nodes at different depths:
   - Root level value
   - Nested 2 levels deep
   - Nested 3 levels deep
   - Array element (e.g., items[0].price)
2. **Expected**: Path displays correctly for each
3. **Verify**: Format is like "user > profile > name"

**Result**: _____ (Pass/Fail)

---

### Test 22: Responsive Design ✅
**Steps**:
1. Resize browser window to different sizes
2. Test on mobile viewport (320px)
3. Test on tablet (768px)
4. Test on desktop (1920px)
5. **Expected**:
   - Buttons still clickable
   - Modal readable
   - Input usable
   - No layout breaks

**Result**: _____ (Pass/Fail)

---

### Test 23: Browser Compatibility ✅
**Steps**: Test in each browser
1. Google Chrome (latest)
2. Firefox (latest)
3. Safari (latest)
4. Edge (latest)

**Expected**: All features work in all browsers

| Browser | Result |
|---------|--------|
| Chrome | ✅/❌ |
| Firefox | ✅/❌ |
| Safari | ✅/❌ |
| Edge | ✅/❌ |

---

### Test 24: Accessibility - Keyboard ✅
**Steps**:
1. Use Tab key to navigate UI
2. Press Enter on buttons
3. Tab through modal elements
4. Press Escape to close modal
5. **Expected**: All operations work with keyboard only

**Result**: _____ (Pass/Fail)

---

### Test 25: Editor Sync ✅
**Steps**:
1. Edit value in visualization via Edit modal
2. Check the left editor immediately
3. **Expected**: 
   - Editor content updates instantly
   - Correct line/column highlighted
   - File marked as changed

**Result**: _____ (Pass/Fail)

---

## Edge Cases

### Edge Case 1: Empty String
**Test**: Edit value to empty string ""
**Expected**: Saves as empty string (not null)

**Result**: _____ (Pass/Fail)

---

### Edge Case 2: Whitespace
**Test**: Edit value to "  " (spaces)
**Expected**: Saved as string with spaces

**Result**: _____ (Pass/Fail)

---

### Edge Case 3: Special Characters
**Test**: Edit value with: `\n \t \r`
**Expected**: Handled correctly

**Result**: _____ (Pass/Fail)

---

### Edge Case 4: Unicode Characters
**Test**: Edit value with: `你好`, `🎉`, `café`
**Expected**: Unicode preserved

**Result**: _____ (Pass/Fail)

---

### Edge Case 5: Very Long String
**Test**: Edit with 1000+ character string
**Expected**: Displays and saves correctly

**Result**: _____ (Pass/Fail)

---

## Regression Tests

### Does Not Break Existing Features
- [ ] Single-click still shows NodeModal (info view)
- [ ] Visualization still renders correctly
- [ ] Graph layout still works
- [ ] Zoom/pan still functional
- [ ] Other modals (Import, Download, etc.) still work
- [ ] Export functionality unchanged
- [ ] Search still works

---

## Performance Tests

### Performance Benchmarks
- Edit save time: < 500ms
- Visualization update: < 200ms
- Modal open time: < 100ms
- No memory leaks (check DevTools Memory)
- No console errors

---

## Test Summary

**Total Tests**: 25 + Edge Cases
**Date Tested**: _______________
**Tester Name**: _______________
**Environment**: 
- OS: _______________
- Browser: _______________
- Node Version: _______________

### Results
- Passed: _____ / 25
- Failed: _____ / 25
- Edge Cases: _____ / 5
- Overall: ✅ Pass / ❌ Fail

### Notes
```
_________________________________________________________________

_________________________________________________________________

_________________________________________________________________
```

### Known Issues (if any)
```
_________________________________________________________________

_________________________________________________________________
```

### Recommendations
```
_________________________________________________________________

_________________________________________________________________
```

---

**Test Report Version**: 1.0
**Date**: November 11, 2025
