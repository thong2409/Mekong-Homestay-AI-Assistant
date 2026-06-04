import { useState } from 'react';

export default function DebugInput({ onSend, disabled }) {
  const [text, setText] = useState('');

  const handleSend = (speaker) => {
    if (!text.trim()) return;
    onSend(text, speaker);
    setText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend('host');
    }
  };

  return (
    <div className="px-4 py-2 bg-gray-100 border-t border-gray-200">
      <div className="flex gap-2 items-center">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Debug: nhập text để gửi..."
          disabled={disabled}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:opacity-50"
        />
        <button
          onClick={() => handleSend('host')}
          disabled={disabled || !text.trim()}
          className="px-3 py-2 bg-green-500 text-white rounded-lg text-sm font-semibold hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap min-h-[40px]"
        >
          🏡 Homestay gửi
        </button>
        <button
          onClick={() => handleSend('guest')}
          disabled={disabled || !text.trim()}
          className="px-3 py-2 bg-gray-600 text-white rounded-lg text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap min-h-[40px]"
        >
          🧳 Khách gửi
        </button>
      </div>
    </div>
  );
}
