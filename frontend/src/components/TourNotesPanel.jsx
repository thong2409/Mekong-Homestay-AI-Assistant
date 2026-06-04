const NOTE_TYPE_LABELS = {
  guest_request: 'Yêu cầu',
  guest_question: 'Câu hỏi',
  incident: 'Sự cố',
  preference: 'Sở thích',
  other: 'Khác',
};

const NOTE_TYPE_ICONS = {
  guest_request: '📋',
  guest_question: '❓',
  incident: '⚠️',
  preference: '⭐',
  other: '📌',
};

export default function TourNotesPanel({ notes }) {
  if (notes.length === 0) {
    return (
      <div className="px-4 py-2 text-sm text-gray-400 text-center">
        Chưa có ghi chú nào trong tour này.
      </div>
    );
  }

  return (
    <div className="px-2 max-h-32 overflow-y-auto">
      <div className="text-xs text-gray-500 font-medium mb-2 px-2">
        📋 Ghi chú tour ({notes.length})
      </div>
      {notes.map((note) => (
        <div
          key={note.id}
          className="flex items-start gap-2 px-3 py-2 mb-1 bg-white border border-gray-200 rounded-lg text-sm"
        >
          <span className="text-base mt-0.5 flex-shrink-0">
            {NOTE_TYPE_ICONS[note.type] || '📌'}
          </span>
          <div className="flex-1 min-w-0">
            <span className="text-xs text-gray-400 font-medium">
              {NOTE_TYPE_LABELS[note.type] || note.type}
            </span>
            <p className="text-gray-700 text-sm">{note.content}</p>
            {note.created_at && (
              <p className="text-xs text-gray-400 mt-0.5">
                {new Date(note.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
