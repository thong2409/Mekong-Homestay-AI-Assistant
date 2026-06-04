export default function TourQuickActions({ onAction, disabled, hasSession }) {
  const actions = [
    { key: 'welcome_script', label: '👋 Chào khách', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'safety_briefing', label: '🦺 Áo phao', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'explain_stop', label: '📍 Giải thích', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'translate_phrase', label: '🔄 Dịch', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700' },
    { key: 'log_note', label: '📝 Ghi chú', color: 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-700' },
    { key: 'end_tour', label: '🏁 Kết thúc', color: 'bg-red-50 border-red-300 hover:bg-red-100 text-red-700' },
  ];

  return (
    <div className="grid grid-cols-3 gap-2">
      {actions.map((a) => (
        <button
          key={a.key}
          onClick={() => onAction(a.key)}
          disabled={disabled}
          className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[44px] ${a.color} disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}
