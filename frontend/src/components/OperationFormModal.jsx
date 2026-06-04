import { useState, useEffect } from 'react';

export default function OperationFormModal({ isOpen, onClose, onSave, initialData, title, fields }) {
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData({ ...initialData });
      } else {
        const empty = {};
        fields.forEach((f) => {
          empty[f.key] = '';
        });
        setFormData(empty);
      }
      setErrors({});
    }
  }, [isOpen, initialData, fields]);

  if (!isOpen) return null;

  const handleChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    fields.forEach((f) => {
      if (f.required && !formData[f.key]?.trim()) {
        newErrors[f.key] = `${f.label} là bắt buộc`;
      }
    });
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>
        <form onSubmit={handleSubmit}>
          {fields.map((f) => (
            <div key={f.key} className="mb-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {f.label}
                {f.required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              <input
                type={f.type || 'text'}
                value={formData[f.key] || ''}
                onChange={(e) => handleChange(f.key, e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[40px] ${
                  errors[f.key] ? 'border-red-400 bg-red-50' : 'border-gray-300'
                }`}
                placeholder={f.placeholder || ''}
              />
              {errors[f.key] && (
                <p className="text-xs text-red-500 mt-1">{errors[f.key]}</p>
              )}
            </div>
          ))}
          <div className="flex justify-end gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-800 bg-gray-200 hover:bg-gray-300 rounded-lg transition-colors min-h-[40px]"
            >
              ❌ Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors min-h-[40px]"
            >
              ✅ Lưu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
