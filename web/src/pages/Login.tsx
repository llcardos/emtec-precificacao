import { useEffect, useState } from 'react';
import { api } from '../api';
import { EyeIcon } from '../components/PasswordInput';

// Ícones inline (mesmo desenho dos ícones Lucide usados no site)
const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const I = {
  user: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4',
  eye: 'M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  shield: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4',
  cpu: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 9h6v6H9zM9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2',
  chevron: 'm9 18 6-6-6-6',
};

export function Login({ onLogin }: { onLogin: (u: any) => void }) {
  const [cred, setCred] = useState({ email: '', password: '' });
  const [captcha, setCaptcha] = useState({ id: '', question: '...' });
  const [answer, setAnswer] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const newCaptcha = () => api('/auth/captcha')
    .then(setCaptcha).then(() => setAnswer(''))
    .catch((err) => { setCaptcha({ id: '', question: '— = ?' }); setError(err.message); });
  useEffect(() => { newCaptcha(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const { token, user } = await api('/auth/login', {
        method: 'POST', body: JSON.stringify({ ...cred, captchaId: captcha.id, captchaAnswer: answer }),
      });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLogin(user);
    } catch (err: any) {
      setError(err.message);
      newCaptcha(); // captcha é de uso único: gera outro a cada tentativa
    } finally { setLoading(false); }
  }

  return (
    <div className="lg-screen">
      <div className="lg-card">
        <aside className="lg-hero">
          <div>
            <div className="lg-brand">
              <div className="lg-logo"><img src="/logo-emtec.svg" alt="EMTEC" /></div>
              <h2>EMTEC</h2>
            </div>
            <h1>MOTOR DE <br /><span>PRECIFICAÇÃO</span></h1>
            <p>Acesse o terminal de controle integrado para gerenciar serviços, regras de cálculo e simulações.</p>
          </div>
          <div className="lg-badges">
            <span><span className="ok"><Icon d={I.shield} size={14} /></span> SSL SECURE</span>
            <span><Icon d={I.cpu} size={14} /> V.1.0.0</span>
          </div>
          <div className="lg-blob a" /><div className="lg-blob b" />
        </aside>

        <div className="lg-panel">
          <div className="lg-head">
            <h3>Protocolo de Acesso</h3>
            <h2>Identificação <br /> Requerida</h2>
          </div>
          <form onSubmit={submit} className="lg-form">
            <div className="lg-group">
              <label>Operador (e-mail)</label>
              <div className="lg-input">
                <span className="lg-icon"><Icon d={I.user} /></span>
                <input autoComplete="username" placeholder="nome@emtec.com" required type="email"
                  value={cred.email} onChange={e => setCred({ ...cred, email: e.target.value })} />
              </div>
            </div>
            <div className="lg-group">
              <label>Chave de Segurança</label>
              <div className="lg-input">
                <span className="lg-icon"><Icon d={I.lock} /></span>
                <input autoComplete="current-password" placeholder="••••••••" required type={show ? 'text' : 'password'}
                  value={cred.password} onChange={e => setCred({ ...cred, password: e.target.value })} />
                <button type="button" className="lg-eye" onClick={() => setShow(!show)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} title={show ? 'Ocultar senha' : 'Mostrar senha'}><EyeIcon off={show} /></button>
              </div>
            </div>

            <div className="lg-captcha">
              <label>Verificação de Segurança (Captcha)</label>
              <div className="lg-captcha-box">
                <span className="lg-question" onClick={newCaptcha} title="Gerar outra">{captcha.question}</span>
                <input autoComplete="off" inputMode="numeric" aria-label="Resposta da verificação de segurança" placeholder="?" required
                  value={answer} onChange={e => setAnswer(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>

            <button type="submit" className="lg-submit" disabled={loading}>
              <span>{loading ? 'Validando...' : 'Iniciar Sessão'}</span>
              <Icon d={I.chevron} size={20} />
            </button>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
          <div className="lg-foot">
            <span className="lg-privacy"><Icon d={I.shield} size={12} /> Nossa Política de Privacidade</span>
            <p>Conexão protegida por criptografia de ponta</p>
          </div>
        </div>
      </div>
    </div>
  );
}
