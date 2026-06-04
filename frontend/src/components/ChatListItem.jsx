import { useState } from 'react';

export default function ChatListItem({ chat, isActive, onSelect, onDelete }) {
  const [showDelete, setShowDelete] = useState(false);

  return (
    <div
      className={`
        flex items-center justify-between px-3 py-2 mx-1 rounded-md cursor-pointer
        transition-colors min-h-[40px]
        ${isActive
          ? 'bg-gray-200 text-gray-900'
          : 'text-gray-600 hover:bg-gray-100'
        }
      `}
      onClick={() => onSelect(chat.id)}
      onMouseEnter={() => setShowDelete(true)}
      onMouseLeave={() => setShowDelete(false)}
    >
      <span className="text-sm truncate flex-1">💬 {chat.name}</span>
      {showDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(chat.id);
          }}
          className="ml-2 text-gray-400 hover:text-red-500 text-xs min-w-[24px] min-h-[24px] flex items-center justify-center"
          aria-label={`Delete chat "${chat.name}"`}
          title="Delete chat"
        >
          🗑
        </button>
      )}
    </div>
  );
}
