import { useState, useEffect, useRef } from 'react';

export default function ChatConfigPanel({ chat, customers, onUpdateChat }) {
  const [name, setName] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestFrom, setGuestFrom] = useState('');
  const [guestTrait, setGuestTrait] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [language, setLanguage] = useState('');
  const [chatStatus, setChatStatus] = useState('active');
  const [checkinDate, setCheckinDate] = useState('');
  const [checkoutDate, setCheckoutDate] = useState('');
  const savedTimerRef = useRef(null);

  // Cleanup saved timer on unmount
  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  // Sync local state when active chat changes
  useEffect(() => {
    if (chat) {
      setName(chat.name || '');
      setGuestName(chat.guest?.name || '');
      setGuestFrom(chat.guest?.from || '');
      setGuestTrait(chat.guest?.trait || '');
      setSelectedCustomerId(chat.customer_id || chat.customerId || '');
      setLanguage(chat.language || '');
      setChatStatus(chat.status || 'active');
      setCheckinDate(chat.checkinDate || '');
      setCheckoutDate(chat.checkoutDate || '');
      setSaved(false);
      setError(null);
    } else {
      setName('');
      setGuestName('');
      setGuestFrom('');
      setGuestTrait('');
      setSelectedCustomerId('');
      setLanguage('');
      setChatStatus('active');
      setCheckinDate('');
      setCheckoutDate('');
      setSaved(false);
      setError(null);
    }
  }, [chat?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!chat) return;
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const data = {
        name: name.trim() || 'New Chat',
        guest: {
          name: guestName.trim(),
          from: guestFrom.trim(),
          trait: guestTrait.trim(),
        },
        language: language || null,
        status: chatStatus,
        checkin_date: checkinDate || null,
        checkout_date: checkoutDate || null,
      };

      // Attach customer_id when a known customer is selected
      if (selectedCustomerId && selectedCustomerId !== '__manual__') {
        data.customer_id = selectedCustomerId;
      }
      // Remove empty guest if all blank
      if (!data.guest.name && !data.guest.from && !data.guest.trait) {
        delete data.guest;
      }

      await onUpdateChat(chat.id, data);
      setSaved(true);
      savedTimerRef.current = setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // No chat selected
  if (!chat) {
    return (
      <div className="flex flex-col h-full bg-gray-50 border border-gray-200">
        <div className="px-3 py-2 font-semibold text-sm text-gray-800 border-b border-gray-200">
          ⚙️ Cấu hình
        </div>
        <p className="text-xs text-gray-500 text-center mt-8 px-3">
          Chọn một chat để cấu hình
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 border border-gray-200">
      <div className="px-3 py-2 font-semibold text-sm text-gray-800 border-b border-gray-200">
        ⚙️ Cấu hình
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {/* Chat name */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Tên chat
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                       focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
            placeholder="Nhập tên chat"
          />
        </div>

        {/* Type & Status */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Loại</label>
            <div className="text-sm text-gray-500 px-2 py-1.5 bg-gray-100 rounded-md">
              {chat?.type === 'assistant' ? '🤖 Assistant' : '🌐 Translation'}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Trạng thái</label>
            <select
              value={chatStatus}
              onChange={(e) => setChatStatus(e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                         focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="deleted">Deleted</option>
            </select>
          </div>
        </div>

        {/* Language */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Ngôn ngữ</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                       focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
          >
            <option value="">Auto</option>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Check-in</label>
            <input
              type="date"
              value={checkinDate}
              onChange={(e) => setCheckinDate(e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                         focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Check-out</label>
            <input
              type="date"
              value={checkoutDate}
              onChange={(e) => setCheckoutDate(e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                         focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
            />
          </div>
        </div>

        {/* Guest info section */}
        <div>
          <div className="flex items-center gap-1 mb-2">
            <span className="text-xs">👤</span>
            <span className="text-xs font-medium text-gray-600">Thông tin khách</span>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Tên khách
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCustomerId(id);
                  if (id === '__manual__') {
                    // Keep current guestName for editing
                  } else if (id === '') {
                    setGuestName('');
                    setGuestFrom('');
                  } else {
                    const cust = customers.find((c) => (c.id || c.customer_id) === id);
                    if (cust) {
                      setGuestName(cust.name || '');
                      setGuestFrom(cust.nationality || '');
                    }
                  }
                }}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400
                           bg-white"
              >
                <option value="">-- Chọn khách --</option>
                {customers.map((cust) => (
                  <option key={cust.id || cust.customer_id} value={cust.id || cust.customer_id}>
                    {cust.name}{cust.nationality ? ` (${cust.nationality})` : ''}
                  </option>
                ))}
                <option value="__manual__">✏️ Nhập tay...</option>
              </select>
              {selectedCustomerId === '__manual__' && (
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full mt-1.5 px-2 py-1.5 text-sm border border-gray-300 rounded-md
                             focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
                  placeholder="Nhập tên khách..."
                />
              )}
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Quốc gia
              </label>
              <input
                type="text"
                value={guestFrom}
                onChange={(e) => setGuestFrom(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400"
                placeholder="VD: Mỹ"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-0.5">
                Đặc điểm
              </label>
              <textarea
                value={guestTrait}
                onChange={(e) => setGuestTrait(e.target.value)}
                rows={3}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-md
                           focus:outline-none focus:ring-1 focus:ring-green-400 focus:border-green-400
                           resize-none"
                placeholder="VD: thích chụp ảnh, đi cùng vợ"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer: save button + status */}
      <div className="px-3 py-3 border-t border-gray-200">
        {error && (
          <p className="text-xs text-red-500 mb-2">{error}</p>
        )}
        {saved && (
          <p className="text-xs text-green-600 mb-2">✅ Đã lưu</p>
        )}
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-2 px-3 bg-green-500 text-white rounded-lg text-sm font-medium
                     hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                     min-h-[40px]"
        >
          {saving ? 'Đang lưu...' : '💾 Lưu'}
        </button>
      </div>
    </div>
  );
}
