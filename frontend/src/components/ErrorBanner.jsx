import { useState, useEffect } from 'react';

export default function ErrorBanner({ error, onDismiss }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!error) return;
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      if (onDismiss) onDismiss();
    }, 8000);
    return () => clearTimeout(timer);
  }, [error]);

  if (!error || !visible) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-lg">
      <div className="flex items-center justify-between p-4 bg-red-100 border border-red-300 text-red-800 rounded-xl shadow-lg text-lg">
        <span>⚠️ {error}</span>
        <button
          onClick={() => {
            setVisible(false);
            if (onDismiss) onDismiss();
          }}
          className="ml-3 text-xl text-red-500 hover:text-red-700 min-h-[44px] min-w-[44px]"
          aria-label="Đóng"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
