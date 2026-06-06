import { useState } from 'react';

export default function SettingsView({ onResetSampleData, onEmbedChats, onBackfillRag }) {
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [embedding, setEmbedding] = useState(false);
  const [embedResult, setEmbedResult] = useState(null);

  // RAG backfill state
  const [backfilling, setBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState(null);
  const [backfillN, setBackfillN] = useState(1);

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

  async function handleBackfill(limit) {
    setBackfilling(true);
    setBackfillResult(null);
    try {
      const result = await onBackfillRag(limit !== undefined ? { limit } : {});
      setBackfillResult(result);
      setTimeout(() => setBackfillResult(null), 8000);
    } catch (err) {
      setBackfillResult({ error: err.message });
    } finally {
      setBackfilling(false);
    }
  }

  return (
    <div className="flex flex-col flex-1">
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚙️</span>
          <h1 className="text-xl font-bold text-green-800">Cài đặt</h1>
        </div>
      </div>
      <div className="flex-1 p-6 bg-gray-50">
        <div className="max-w-lg space-y-4">
          {/* Data Management */}
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Dữ liệu</h2>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] ${
                    resetConfirm
                      ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                  aria-label="Reset dữ liệu mẫu"
                  title="Khôi phục toàn bộ dữ liệu mẫu (chat + đặt phòng/tour/món)"
                >
                  {resetting ? '⏳ Đang reset...' : resetConfirm ? '⚠️ Xác nhận reset?' : '🔄 Nạp dữ liệu mẫu'}
                </button>
                <span className="text-xs text-gray-400">Khôi phục dữ liệu mẫu về trạng thái ban đầu</span>
              </div>
            </div>
          </section>

          {/* RAG Embedding */}
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">RAG Embedding</h2>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <button
                  onClick={handleEmbed}
                  disabled={embedding}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] bg-purple-100 text-purple-700 hover:bg-purple-200"
                  aria-label="Embed chats"
                  title="Tạo vector embedding cho tất cả messages chưa được embed"
                >
                  {embedding ? '⏳ Đang embed...' : '🧠 Embed Chats'}
                </button>
                <span className="text-xs text-gray-400">Tạo vector embedding cho tất cả messages</span>
              </div>
              {embedResult && (
                <p className={`text-xs ${embedResult.error ? 'text-red-500' : 'text-green-600'}`}>
                  {embedResult.error || embedResult.message || `Total: ${embedResult.total}`}
                </p>
              )}
            </div>
          </section>

          {/* RAG Backfill */}
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">RAG Backfill</h2>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => handleBackfill()}
                  disabled={backfilling}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-medium transition-colors min-h-[48px] bg-green-100 text-green-700 hover:bg-green-200"
                  aria-label="Backfill all RAG memories"
                  title="Trích xuất và embed ký ức từ tất cả conversation"
                >
                  {backfilling ? '⏳ Đang backfill...' : '🧩 Backfill All'}
                </button>
                <span className="text-xs text-gray-400">Trích xuất ký ức từ tất cả conversations</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-0">
                  <input
                    type="number"
                    min="1"
                    value={backfillN}
                    onChange={(e) => setBackfillN(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-14 h-[48px] text-center text-sm border border-green-200 rounded-l-xl bg-white text-gray-700 focus:outline-none focus:border-green-400"
                    aria-label="Số conversation cần backfill"
                    title="Số conversation gần nhất cần backfill"
                  />
                  <button
                    onClick={() => handleBackfill(backfillN)}
                    disabled={backfilling}
                    className="flex items-center gap-1 px-4 py-2 rounded-r-xl text-sm font-medium transition-colors min-h-[48px] bg-green-100 text-green-700 hover:bg-green-200 border-l border-green-200"
                    aria-label="Backfill last N RAG memories"
                    title={`Trích xuất và embed ký ức từ ${backfillN} conversation gần nhất`}
                  >
                    {backfilling ? '⏳' : 'Backfill N'}
                  </button>
                </div>
                <span className="text-xs text-gray-400">Trích xuất ký ức từ N conversations gần nhất</span>
              </div>
              {backfillResult && (
                <p className={`text-xs max-w-lg ${backfillResult.error ? 'text-red-500' : 'text-green-600'}`}>
                  {backfillResult.error
                    ? `❌ ${backfillResult.error}`
                    : `✅ ${backfillResult.memories_inserted || 0} inserted, ${backfillResult.memories_skipped || 0} skipped${backfillResult.errors?.length ? `, ${backfillResult.errors.length} errs` : ''}`}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
