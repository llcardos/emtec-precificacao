import { useEffect, useState } from 'react';
import { subscribe, dismiss, type Toast } from './toast';

const ICON: Record<Toast['type'], string> = { success: '✓', error: '!', info: 'i' };

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => subscribe(setItems), []);

  // aria-live: leitores de tela anunciam a mensagem (acessibilidade)
  return (
    <div className="toaster" aria-live="polite" role="status">
      {items.map(t => (
        <div key={t.id} className={`toast ${t.type}`} onClick={() => dismiss(t.id)} title="Fechar">
          <span className="toast-icon">{ICON[t.type]}</span>
          <span>{t.message}</span>
          <span className="toast-bar" />
        </div>
      ))}
    </div>
  );
}
