import { useEffect, useState } from 'react';
import { api } from '../api';
import { toast } from '../components/toast';
import { Avatar, ROLE_LABEL } from '../components/UserMenu';
import { PasswordInput } from '../components/PasswordInput';

// Mesmas regras da API, para dar retorno imediato enquanto digita
const RULES = [
  { test: (s: string) => s.length >= 8, label: 'Pelo menos 8 caracteres' },
  { test: (s: string) => /[A-Za-z]/.test(s), label: 'Ao menos uma letra' },
  { test: (s: string) => /\d/.test(s), label: 'Ao menos um número' },
  { test: (s: string) => /[^A-Za-z0-9]/.test(s), label: 'Um símbolo (recomendado)', optional: true },
];

export function Profile({ onUpdate }: { onUpdate: (u: any) => void }) {
  const [me, setMe] = useState<any>(null);
  const [name, setName] = useState('');
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState<'' | 'name' | 'pwd'>('');

  useEffect(() => {
    api('/me').then(u => { setMe(u); setName(u.name); }).catch(e => toast.error(e.message));
  }, []);

  const score = RULES.filter(r => r.test(pwd.newPassword)).length;
  const strength = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'][score];
  const required = RULES.filter(r => !r.optional).every(r => r.test(pwd.newPassword));
  const matches = pwd.newPassword !== '' && pwd.newPassword === pwd.confirm;

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setBusy('name');
    try {
      const u = await api('/me', { method: 'PUT', body: JSON.stringify({ name }) });
      setMe(u);
      onUpdate({ name: u.name, email: u.email, role: u.role });
      toast.success('Nome atualizado');
    } catch (err: any) { toast.error(err.message); }
    finally { setBusy(''); }
  }

  async function savePwd(e: React.FormEvent) {
    e.preventDefault();
    if (!required) return toast.error('A nova senha não atende aos requisitos');
    if (!matches) return toast.error('A confirmação não confere com a nova senha');
    setBusy('pwd');
    try {
      await api('/me/password', { method: 'PUT', body: JSON.stringify({ currentPassword: pwd.currentPassword, newPassword: pwd.newPassword }) });
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Senha alterada com sucesso');
    } catch (err: any) { toast.error(err.message); }
    finally { setBusy(''); }
  }

  if (!me) return <p className="muted">Carregando perfil…</p>;
  const since = new Date(me.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Meu perfil</h2>
          <p className="muted">Seus dados de acesso. O perfil (papel) só pode ser alterado por um administrador.</p>
        </div>
      </div>

      <div className="profile-layout">
        <aside className="card profile-card">
          <Avatar name={me.name} size={88} />
          <h3>{me.name}</h3>
          <small className="muted">{me.email}</small>
          <span className={`role ${me.role}`}>{ROLE_LABEL[me.role] ?? me.role}</span>
          <dl>
            <dt>Membro desde</dt><dd>{since}</dd>
            <dt>Permissões</dt>
            <dd>{me.role === 'admin' ? 'Cadastrar e alterar regras e cadastros; calcular' : 'Consultar cadastros e regras; calcular'}</dd>
          </dl>
        </aside>

        <div className="profile-forms">
          <form className="card" onSubmit={saveName}>
            <h4>Dados pessoais</h4>
            <div className="grid-2">
              <label>Nome <input value={name} onChange={e => setName(e.target.value)} required minLength={2} /></label>
              <label>E-mail <input value={me.email} disabled title="O e-mail é o identificador de acesso" /></label>
            </div>
            <div className="form-foot">
              <button type="submit" disabled={busy === 'name' || name.trim() === me.name}>{busy === 'name' ? 'Salvando…' : 'Salvar nome'}</button>
            </div>
          </form>

          <form className="card" onSubmit={savePwd}>
            <h4>Alterar senha</h4>
            <div className="grid-pwd">
              <label className="span-all">Senha atual
                <PasswordInput autoComplete="current-password" value={pwd.currentPassword}
                  onChange={e => setPwd({ ...pwd, currentPassword: e.target.value })} required />
              </label>
              <label>Nova senha
                <PasswordInput autoComplete="new-password" value={pwd.newPassword}
                  onChange={e => setPwd({ ...pwd, newPassword: e.target.value })} required />
              </label>
              <label>Confirmar nova senha
                <PasswordInput autoComplete="new-password" value={pwd.confirm}
                  className={pwd.confirm && !matches ? 'invalid' : ''} onChange={e => setPwd({ ...pwd, confirm: e.target.value })} required />
                {pwd.confirm && !matches && <small className="error">As senhas não conferem</small>}
              </label>
            </div>

            {pwd.newPassword && (
              <div className="strength">
                <div className="meter"><span style={{ width: `${(score / 4) * 100}%` }} className={`s${score}`} /></div>
                <small className="muted">Força: <b>{strength}</b></small>
              </div>
            )}
            <ul className="pwd-rules">
              {RULES.map(r => <li key={r.label} className={r.test(pwd.newPassword) ? 'ok' : ''}>{r.test(pwd.newPassword) ? '✓' : '○'} {r.label}</li>)}
            </ul>

            <div className="form-foot">
              <button type="submit" disabled={busy === 'pwd' || !required || !matches || !pwd.currentPassword}>
                {busy === 'pwd' ? 'Alterando…' : 'Alterar senha'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
