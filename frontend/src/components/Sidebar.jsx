import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';
import ChatConfigPanel from './ChatConfigPanel';

export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
  onUpdateChat,
}) {
  const panelWidth = 240;
  const activeChat = activeChatId ? chats.find((c) => c.id === activeChatId) || null : null;

  return (
    <div className="flex h-full flex-shrink-0">
      <SidebarTabs activeTab={activeTab} onTabChange={onTabChange} />

      {activeTab === 'chats' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatsPanel
            chats={chats}
            activeChatId={activeChatId}
            onSelectChat={onSelectChat}
            onCreateChat={onCreateChat}
            onDeleteChat={onDeleteChat}
          />
        </div>
      )}

      {activeTab === 'config' && (
        <div style={{ width: panelWidth }} className="flex-shrink-0">
          <ChatConfigPanel
            chat={activeChat}
            onUpdateChat={onUpdateChat}
          />
        </div>
      )}
    </div>
  );
}
