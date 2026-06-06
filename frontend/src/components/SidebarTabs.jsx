export default function SidebarTabs({ activeTab, onTabChange }) {
  const tabs = [
    { key: 'chats', icon: '💬', label: 'Chats' },
    { key: 'operations', icon: '🏨', label: 'Vận hành' },
    { key: 'calendar', icon: '📅', label: 'Lịch' },
    { key: 'tour', icon: '🚣', label: 'Tour Sông Nước' },
    { key: 'settings', icon: '⚙️', label: 'Cài đặt' },
  ];

  return (
    <div className="flex flex-col items-start py-2 gap-1 bg-green-50 border-r border-gray-200 px-1.5">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`
              flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium
              transition-colors min-h-[40px] w-full whitespace-nowrap
              ${isActive
                ? 'bg-green-500 text-white shadow-sm'
                : 'text-gray-600 hover:bg-green-200 hover:text-gray-700'
              }
            `}
            aria-label={tab.label}
          >
            <span className="text-base">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
