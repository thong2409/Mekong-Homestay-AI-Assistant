import { useState } from 'react';

export default function Header({ onOpenDiary, onResetSampleData, onEmbedChats }) {
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [embedding, setEmbedding] = useState(false);
  const [embedResult, setEmbedResult] = useState(null);

  async function handleReset() {
    if (!resetConfirm) {
      setResetConfirm(true);
      setTimeout(() => setResetConfirm(false), 4000);
      return;
    }
    setResetting(true);
    setResetConfirm(false);
    try {
      await onResetSampleData();
    } finally {
      setResetting(false);
    }
  }

  async function handleEmbed() {
    setEmbedding(true);
    setEmbedResult(null);
    try {
      const result = await onEmbedChats();
      setEmbedResult(result);
      setTimeout(() => setEmbedResult(null), 5000);
    } catch (err) {
      setEmbedResult({ error: err.message });
    } finally {
      setEmbedding(false);
    }
  }

  return (
    <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🏡</span>
        <h1 className="text-xl font-bold text-green-800">Mekong Homestay</h1>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={handleReset}
          disabled={resetting}
          className={`flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] min-w-[48px] ${
            resetConfirm
              ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
          aria-label="Reset dữ liệu mẫu"
          title="Khôi phục toàn bộ dữ liệu mẫu (chat + đặt phòng/tour/món)"
        >
          {resetting ? '⏳' : resetConfirm ? '⚠️ Xác nhận reset?' : '🔄 Mẫu'}
        </button>
        <button
          onClick={handleEmbed}
          disabled={embedding}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] min-w-[48px] bg-purple-100 text-purple-700 hover:bg-purple-200"
          aria-label="Embed chats"
          title="Tạo vector embedding cho tất cả messages chưa được embed"
        >
          {embedding ? '⏳' : '🧠 Embed'}
        </button>
        <button
          onClick={onOpenDiary}
          className="flex items-center gap-2 px-4 py-2 bg-amber-200 text-amber-900 rounded-xl text-lg font-semibold hover:bg-amber-300 transition-colors min-h-[48px] min-w-[48px]"
          aria-label="Sổ Nhật Ký"
        >
          📒 Sổ Nhật Ký
        </button>
        {embedResult && (
          <span className={`text-xs ml-2 ${embedResult.error ? 'text-red-500' : 'text-green-600'}`}>
            {embedResult.error || embedResult.message || `Total: ${embedResult.total}`}
          </span>
        )}
      </div>
    </header>
  );
}
