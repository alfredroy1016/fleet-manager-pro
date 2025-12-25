import React, { useEffect, useState } from 'react';

type Toast = { id: number; message: string; type?: 'info' | 'success' | 'error' };

const Toaster: React.FC = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let id = 0;
    const handler = (ev: Event) => {
      const d = (ev as CustomEvent)?.detail;
      const message = d?.message || 'Updated';
      const type = d?.type || 'info';
      const t: Toast = { id: ++id, message, type };
      setToasts((s) => [...s, t]);
      setTimeout(() => {
        setToasts((s) => s.filter(x => x.id !== t.id));
      }, 3500);
    };

    const refreshHandler = () => {
      const t: Toast = { id: ++id, message: 'Data refreshed', type: 'success' };
      setToasts((s) => [...s, t]);
      setTimeout(() => setToasts((s) => s.filter(x => x.id !== t.id)), 2000);
    };

    window.addEventListener('fm:toast', handler as EventListener);
    window.addEventListener('fm:data-updated', refreshHandler as EventListener);
    return () => {
      window.removeEventListener('fm:toast', handler as EventListener);
      window.removeEventListener('fm:data-updated', refreshHandler as EventListener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map(t => (
        <div key={t.id} className={`px-4 py-2 rounded-lg shadow-md text-sm ${t.type === 'error' ? 'bg-red-600 text-white' : 'bg-white border border-gray-200'}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
};

export default Toaster;