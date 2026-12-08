import { useEffect, useState } from 'react';
import { api } from '../api';
import { toast } from '../components/toast';

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function Calculator() {
  const [lists, setLists] = useState<{ services: any[]; categories: any[]; regions: any[] }>({ services: [], categories: [], regions: [] });
  const [form, setForm] = useState<any>({ serviceCode: 2, categoryCode: 3, regionCode: 1, quantity: 60 });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([api('/services'), api('/categories'), api('/regions')])
      .then(([services, categories, regions]) => setLists({
        services: services.filter((s: any) => s.active),
        categories: categories.filter((c: any) => c.active),
        regions: regions.filter((r: any) => r.active),
      }))
      .catch((err) => toast.error(err.message));
  }, []);

  // Campo vazio fica vazio durante a digitação; só vira número ao calcular
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value === '' ? '' : Number(e.target.value) });
  const step = (d: number) => setForm({ ...form, quantity: Math.max(1, (Number(form.quantity) || 0) + d) });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isInteger(form.quantity) || form.quantity < 1) return toast.error('Informe uma quantidade inteira maior que zero');
    setLoading(true);
    try { setResult(await api('/calculate', { method: 'POST', body: JSON.stringify(form) })); }
    catch (err: any) { toast.error(err.message); }
    finally { setLoading(false); }
  }

  const applied = result?.steps.filter((s: any) => s.applied) ?? [];
  const diff = result ? result.finalUnitPrice - result.initialUnitPrice : 0;

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Calcular serviço</h2>
          <p className="muted">Simule o preço e veja, passo a passo, quais regras foram avaliadas e aplicadas.</p>
        </div>
      </div>

      <div className="calc-layout">
        <form onSubmit={submit} className="card calc-form">
          <label>Serviço
            <select value={form.serviceCode} onChange={set('serviceCode')}>
              {lists.services.map(s => <option key={s._id} value={s.code}>{s.name} · {brl(s.basePrice)}</option>)}
            </select>
          </label>
          <label>Categoria do cliente
            <select value={form.categoryCode} onChange={set('categoryCode')}>
              {lists.categories.map(c => <option key={c._id} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          <label>Região de atendimento
            <select value={form.regionCode} onChange={set('regionCode')}>
              {lists.regions.map(r => <option key={r._id} value={r.code}>{r.name} · × {r.priceFactor}</option>)}
            </select>
          </label>
          <label>Quantidade
            <div className="stepper">
              <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Diminuir">−</button>
              <input type="number" min={1} value={form.quantity} onChange={set('quantity')} />
              <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Aumentar">+</button>
            </div>
          </label>
          <button type="submit" disabled={loading}>{loading ? 'Calculando…' : 'Calcular'}</button>
        </form>

        <div className="card calc-result">
          {!result ? (
            <div className="empty">
              <p className="muted">Preencha os dados e clique em <b>Calcular</b> para ver a memória de cálculo.</p>
            </div>
          ) : (
            <>
              <div className="totals">
                <div>
                  <small className="eyebrow">Valor unitário final</small>
                  <div className="big">{brl(result.finalUnitPrice)}</div>
                  <small className={diff < 0 ? 'down' : diff > 0 ? 'up' : 'muted'}>
                    {diff === 0 ? 'sem ajustes' : `${diff < 0 ? '−' : '+'}${brl(Math.abs(diff))} em relação ao inicial`}
                  </small>
                </div>
                <div className="total-box">
                  <small className="eyebrow">Total · {result.quantity} un.</small>
                  <div className="big accent">{brl(result.total)}</div>
                </div>
              </div>

              <h4>Memória de cálculo</h4>
              <ol className="timeline">
                <li className="start">
                  <span className="dot" />
                  <div><b>Valor inicial</b>
                    <p className="muted">{brl(result.basePrice)} × fator da região {result.regionFactor} = <b>{brl(result.initialUnitPrice)}</b></p>
                  </div>
                </li>
                {result.steps.map((s: any) => (
                  <li key={s.rule} className={s.applied ? `applied ${s.type}` : 'skipped'}>
                    <span className="dot" />
                    <div>
                      <b>{s.rule === 'FAIXA' ? s.name : `${s.rule} · ${s.name}`}</b>
                      {s.applied ? (
                        <p>
                          <span className={`act ${s.type}`}>
                            {s.type === 'discount' ? '−' : '+'}{s.valueType === 'percent' ? `${s.value}%` : brl(s.value)} ({brl(s.amount)})
                          </span>{' '}
                          {brl(s.before)} → <b>{brl(s.after)}</b>
                        </p>
                      ) : <p className="muted">Não aplicada · {s.reason}</p>}
                    </div>
                  </li>
                ))}
                <li className="end">
                  <span className="dot" />
                  <div><b>Valor final</b><p><b>{brl(result.finalUnitPrice)}</b> × {result.quantity} = <b className="accent">{brl(result.total)}</b></p></div>
                </li>
              </ol>
              <p className="muted">{applied.length} de {result.steps.length} regras aplicadas.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
