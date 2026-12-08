import { useState } from 'react';
import { api } from './api';
import { Calculator } from './pages/Calculator';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') ?? 'null'));
  const [cred, setCred] = useState({ email: 'admin@emtec.com', password: '' });
  const [error, setError] = useState('');

  async function login(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: JSON.stringify(cred) });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      setUser(user);
    } catch (err: any) { setError(err.message); }
  }

  if (!user) return (
    <form onSubmit={login} className="card login">
      <h2>EMTEC · Precificação</h2>
      <input placeholder="E-mail" value={cred.email} onChange={e => setCred({ ...cred, email: e.target.value })} />
      <input placeholder="Senha" type="password" value={cred.password} onChange={e => setCred({ ...cred, password: e.target.value })} />
      <button>Entrar</button>
      {error && <p className="error">{error}</p>}
    </form>
  );

  return (
    <div className="container">
      <header className="row">
        <h1>EMTEC · Precificação</h1>
        <span>{user.name} ({user.role}) <button onClick={() => { localStorage.clear(); setUser(null); }}>Sair</button></span>
      </header>
      <Calculator />
    </div>
  );
}
