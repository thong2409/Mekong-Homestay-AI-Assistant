import SidebarTabs from './SidebarTabs';
import ChatsPanel from './ChatsPanel';

export default function Sidebar({
  activeTab,
  onTabChange,
  chats,
  activeChatId,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
}) {
  const panelWidth = 240;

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
    </div>
  );
}
