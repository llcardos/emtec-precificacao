import { useEffect, useRef, useState } from 'react';

export const ROLE_LABEL: Record<string, string> = { admin: 'Administrador', operator: 'Operador' };
export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{initials(name)}</span>;
}

export function UserMenu({ user, onProfile, onLogout }: { user: any; onProfile: () => void; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Fecha ao clicar fora ou apertar ESC
  useEffect(() => {
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', click);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', click); document.removeEventListener('keydown', key); };
  }, []);

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-chip" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={user.name} size={36} />
        <span className="user-text">
          <b>{user.name}</b>
          <small className={`role ${user.role}`}>{ROLE_LABEL[user.role] ?? user.role}</small>
        </span>
        <span className={`caret ${open ? 'up' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-head">
            <Avatar name={user.name} size={44} />
            <div><b>{user.name}</b>{user.email && <small className="muted">{user.email}</small>}</div>
          </div>
          <button role="menuitem" onClick={() => { setOpen(false); onProfile(); }}>Meu perfil</button>
          <button role="menuitem" className="danger" onClick={onLogout}>Sair</button>
        </div>
      )}
    </div>
  );
}
