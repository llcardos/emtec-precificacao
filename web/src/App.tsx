import { useState } from 'react';
import { api } from './api';
import { ThemeToggle } from './components/ThemeToggle';
import { Login } from './pages/Login';
import { ParticleNetwork } from './components/ParticleNetwork';
import { Calculator } from './pages/Calculator';
import { Rules } from './pages/Rules';
import { Catalog } from './pages/Catalog';

const TABS = ['Cálculo', 'Regras', 'Serviços', 'Categorias', 'Regiões', 'Faixas'] as const;

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') ?? 'null'));
  const [cred, setCred] = useState({ email: 'admin@emtec.com', password: '' });
  const [error, setError] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Cálculo');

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
    <>
      <ParticleNetwork />
      <ThemeToggle floating />
      <Login onLogin={setUser} />
    </>
  );

  // A tela só esconde botões; quem garante a permissão de verdade é a API (403)
  const canEdit = user.role === 'admin';

  return (
    <>
    <ParticleNetwork />
    <div className="container">
      <header className="row">
        <div className="brand"><img src="/logo-emtec.svg" alt="EMTEC" /><h1>EMTEC · Precificação</h1></div>
        <span className="row"><ThemeToggle />{user.name} ({user.role}) <button onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); }}>Sair</button></span>
      </header>
      <nav className="tabs">
        {TABS.map(t => <button key={t} className={t === tab ? 'active' : 'secondary'} onClick={() => setTab(t)}>{t}</button>)}
      </nav>

      {tab === 'Cálculo' && <Calculator />}
      {tab === 'Regras' && <Rules canEdit={canEdit} />}
      {tab === 'Serviços' && <Catalog title="Serviços" path="/services" canEdit={canEdit}
        cols={[{ key: 'code', label: 'Código', type: 'number' }, { key: 'name', label: 'Nome' }, { key: 'basePrice', label: 'Valor base', type: 'number' }]} />}
      {tab === 'Categorias' && <Catalog title="Categorias de cliente" path="/categories" canEdit={canEdit}
        cols={[{ key: 'code', label: 'Código', type: 'number' }, { key: 'name', label: 'Nome' }]} />}
      {tab === 'Regiões' && <Catalog title="Regiões" path="/regions" canEdit={canEdit}
        cols={[{ key: 'code', label: 'Código', type: 'number' }, { key: 'name', label: 'Nome' }, { key: 'priceFactor', label: 'Fator', type: 'number' }]} />}
      {tab === 'Faixas' && <Catalog title="Faixas de utilização" path="/usage-bands" canEdit={canEdit}
        cols={[{ key: 'minQty', label: 'Qtd inicial', type: 'number' }, { key: 'maxQty', label: 'Qtd final (vazio = sem limite)', type: 'number' }, { key: 'surchargePct', label: 'Acréscimo %', type: 'number' }]} />}
    </div>
    </>
  );
}
