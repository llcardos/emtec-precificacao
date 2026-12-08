import { useState } from 'react';
import { api } from './api';
import { Toaster } from './components/Toaster';
import { toast } from './components/toast';

// Avisa uma única vez após o reload causado por token expirado
if (sessionStorage.getItem('sessionExpired')) {
  sessionStorage.removeItem('sessionExpired');
  setTimeout(() => toast.info('Sua sessão expirou. Entre novamente.'), 300);
}
import { ThemeToggle } from './components/ThemeToggle';
import { Login } from './pages/Login';
import { ParticleNetwork } from './components/ParticleNetwork';
import { Calculator } from './pages/Calculator';
import { Rules } from './pages/Rules';
import { Catalog } from './pages/Catalog';
import { Profile } from './pages/Profile';
import { UserMenu } from './components/UserMenu';

const TABS = ['Cálculo', 'Regras', 'Serviços', 'Categorias', 'Regiões', 'Faixas'] as const;

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') ?? 'null'));
  const [cred, setCred] = useState({ email: 'admin@emtec.com', password: '' });
  const [error, setError] = useState('');
  const [tab, setTab] = useState<string>('Cálculo');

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
      <Toaster />
      <ThemeToggle floating />
      <Login onLogin={setUser} />
    </>
  );

  // A tela só esconde botões; quem garante a permissão de verdade é a API (403)
  const canEdit = user.role === 'admin';
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setTab('Cálculo'); };
  const updateUser = (u: any) => { localStorage.setItem('user', JSON.stringify(u)); setUser(u); };

  return (
    <>
    <ParticleNetwork />
      <Toaster />
    <div className="container">
      <header className="row">
        <div className="brand"><img src="/logo-emtec.svg" alt="EMTEC" /><h1>EMTEC · Precificação</h1></div>
        <div className="row header-right"><ThemeToggle /><UserMenu user={user} onProfile={() => setTab('Perfil')} onLogout={logout} /></div>
      </header>
      <nav className="tabs">
        {TABS.map(t => <button key={t} className={t === tab ? 'active' : 'secondary'} onClick={() => setTab(t)}>{t}</button>)}
      </nav>

      {tab === 'Cálculo' && <Calculator />}
      {tab === 'Perfil' && <Profile onUpdate={updateUser} />}
      {tab === 'Regras' && <Rules canEdit={canEdit} />}
      {tab === 'Serviços' && <Catalog title="Serviços" singular="Serviço" path="/services" canEdit={canEdit}
        subtitle="Valor base de cada serviço, antes de região, regras e faixa."
        cols={[{ key: 'code', label: 'Código', type: 'number', readOnly: true }, { key: 'name', label: 'Nome', placeholder: 'Ex: Treinamento' },
          { key: 'basePrice', label: 'Valor base', type: 'number', format: 'money', placeholder: '0,00' }]} />}
      {tab === 'Categorias' && <Catalog title="Categorias de cliente" singular="Categoria" path="/categories" canEdit={canEdit}
        subtitle="Usadas nas condições das regras (ex: desconto para Estratégico)."
        cols={[{ key: 'code', label: 'Código', type: 'number', readOnly: true }, { key: 'name', label: 'Nome', placeholder: 'Ex: Parceiro' }]} />}
      {tab === 'Regiões' && <Catalog title="Regiões" singular="Região" path="/regions" canEdit={canEdit}
        subtitle="O fator multiplica o valor base antes das regras."
        cols={[{ key: 'code', label: 'Código', type: 'number', readOnly: true }, { key: 'name', label: 'Nome', placeholder: 'Ex: Internacional' },
          { key: 'priceFactor', label: 'Fator de preço', type: 'number', format: 'factor', placeholder: '1,00', hint: '1,10 = 10% mais caro' }]} />}
      {tab === 'Faixas' && <Catalog title="Faixas de utilização" singular="Faixa" path="/usage-bands" canEdit={canEdit}
        subtitle="Acréscimo pela quantidade. Entra por último no cálculo (grupo FAIXA) e não pode haver sobreposição."
        titleOf={(b) => `${b.minQty} a ${b.maxQty === null || b.maxQty === '' || b.maxQty === undefined ? '∞' : b.maxQty} unidades`}
        cols={[{ key: 'minQty', label: 'Qtd inicial', type: 'number', format: 'qty', placeholder: '1' },
          { key: 'maxQty', label: 'Qtd final', type: 'number', format: 'qty', optional: true, placeholder: 'vazio = sem limite', hint: 'Deixe vazio para "ou superior"' },
          { key: 'surchargePct', label: 'Acréscimo', type: 'number', format: 'pct', placeholder: '0' }]} />}
    </div>
    </>
  );
}
