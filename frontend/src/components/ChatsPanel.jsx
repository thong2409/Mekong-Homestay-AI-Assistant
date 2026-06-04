import ChatListItem from './ChatListItem';

export default function ChatsPanel({ chats, activeChatId, onSelectChat, onCreateChat, onDeleteChat }) {
  return (
    <div className="flex flex-col h-full bg-gray-50 border-r border-gray-200">
      <div className="px-3 py-2 font-semibold text-sm text-gray-800 border-b border-gray-200">
        💬 Chats
      </div>

      <div className="px-2 py-2">
        <button
          onClick={onCreateChat}
          className="w-full py-2 px-3 border border-dashed border-green-400 bg-green-50 text-green-700
                     rounded-lg text-sm font-medium hover:bg-green-100 transition-colors
                     min-h-[40px]"
          aria-label="Create new chat"
        >
          + New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-1 pb-2">
        {chats.length === 0 ? (
          <p className="text-xs text-gray-500 text-center mt-8 px-2">
            No chats yet. Create one to start.
          </p>
        ) : (
          chats.map((chat) => (
            <ChatListItem
              key={chat.id}
              chat={chat}
              isActive={chat.id === activeChatId}
              onSelect={onSelectChat}
              onDelete={onDeleteChat}
            />
          ))
        )}
      </div>
    </div>
  );
}
