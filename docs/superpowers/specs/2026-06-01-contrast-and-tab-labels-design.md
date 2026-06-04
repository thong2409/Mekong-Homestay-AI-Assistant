# Contrast & Tab Labels — Design Spec

**Date:** 2026-06-01
**Type:** UI enhancement
**Approach:** Selective contrast increase (Phương án A)

## Goal

Tăng độ tương phản (contrast) toàn bộ giao diện Mekong Homestay và thêm text label cho các tab Chat / Vận hành để dễ đọc hơn.

## Changes by Component

### 1. SidebarTabs (`SidebarTabs.jsx`)

**Tab icon+text:**
- Mỗi tab: icon + text bên cạnh (vd: `💬 Chat`, `⚙️ Vận hành`)
- Nút mở rộng chiều ngang: `w-10` → `w-auto px-3`, thêm `gap-1.5` giữa icon và text
- Thêm `text-sm font-medium` cho label

**Contrast:**
- Inactive: `text-gray-400` → `text-gray-600`
- Hover: `hover:bg-green-100` → `hover:bg-green-200`
- Active: giữ nguyên `bg-green-500 text-white`

### 2. OperationsTable (`OperationsTable.jsx`)

- Header text: `text-gray-600` → `text-gray-800`
- Header bg: `bg-gray-50` → `bg-gray-100`
- Header border: `border-gray-200` → `border-gray-300`
- Row border: `border-gray-100` → `border-gray-200`
- Row hover: `hover:bg-blue-50/50` → `hover:bg-blue-100`
- Empty state text: `text-gray-400` → `text-gray-500`
- StatusBadge: giữ nguyên (đã có contrast tốt)

### 3. ChatBubble (`ChatBubble.jsx`)

- Speaker label: `text-gray-400` → `text-gray-500` + `font-medium`
- System bubble: `text-gray-700` → `text-gray-800`
- Action card border: `border-amber-300` → `border-amber-400`
- Speak button: `text-blue-500` → `text-blue-600`

### 4. ChatWindow (`ChatWindow.jsx`)

- Empty state: `text-gray-400` → `text-gray-500`

### 5. ChatsPanel (`ChatsPanel.jsx`)

- Header: `text-gray-700` → `text-gray-800`
- Empty state: `text-gray-400` → `text-gray-500`

### 6. RecordingArea (`RecordingArea.jsx`)

- Guest button: `bg-gray-500` → `bg-gray-600`

### 7. Header (`Header.jsx`)

- Title: `text-green-700` → `text-green-800`
- Diary button: `bg-amber-100 text-amber-800` → `bg-amber-200 text-amber-900`

### 8. OperationFormModal (`OperationFormModal.jsx`)

- Field label: `text-gray-600` → `text-gray-700`
- Cancel button: `text-gray-600 bg-gray-100 hover:bg-gray-200` → `text-gray-700 bg-gray-200 hover:bg-gray-300`

### 9. SummaryModal (`SummaryModal.jsx`)

- Close (✕) button: `text-gray-400 hover:text-gray-600` → `text-gray-500 hover:text-gray-700`
- "Đóng" button: `bg-gray-200 text-gray-700` → `bg-gray-300 text-gray-800`

## Files Touched

| File | Changes |
|------|---------|
| `frontend/src/components/SidebarTabs.jsx` | Tab icon+text, contrast |
| `frontend/src/components/OperationsTable.jsx` | Table contrast |
| `frontend/src/components/ChatBubble.jsx` | Label + bubble contrast |
| `frontend/src/components/ChatWindow.jsx` | Empty state contrast |
| `frontend/src/components/ChatsPanel.jsx` | Header + empty contrast |
| `frontend/src/components/RecordingArea.jsx` | Button contrast |
| `frontend/src/components/Header.jsx` | Title + button contrast |
| `frontend/src/components/OperationFormModal.jsx` | Label + button contrast |
| `frontend/src/components/SummaryModal.jsx` | Close button contrast |

## What Stays the Same

- Layout structure and component hierarchy
- Color palette (green/amber/blue/gray — just shifted 1-2 steps darker)
- All functionality and logic
- StatusBadge colors
- Tailwind config and CSS

## Not in Scope

- Redesigning component layout
- Changing color scheme
- Adding new features
- Accessibility audit beyond contrast
