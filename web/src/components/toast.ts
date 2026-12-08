/**
 * Mini "store" de toasts (padrão pub/sub): qualquer arquivo chama toast.error('...')
 * sem precisar de Context nem prop drilling; o <Toaster /> se inscreve e desenha.
 */
export type Toast = { id: number; type: 'success' | 'error' | 'info'; message: string };
type Listener = (toasts: Toast[]) => void;

let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach(l => l(toasts));

export function dismiss(id: number) {
  toasts = toasts.filter(t => t.id !== id);
  emit();
}

function push(type: Toast['type'], message: string, ms = type === 'error' ? 6000 : 3500) {
  const id = ++seq;
  toasts = [...toasts.slice(-3), { id, type, message }]; // no máximo 4 na tela
  emit();
  setTimeout(() => dismiss(id), ms);                   // some sozinho
}

export const toast = {
  success: (m: string) => push('success', m),
  error: (m: string) => push('error', m),
  info: (m: string) => push('info', m),
};

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
