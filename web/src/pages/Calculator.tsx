import { useEffect, useState } from 'react';
import { api } from '../api';

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function Calculator() {
  const [lists, setLists] = useState<{ services: any[]; categories: any[]; regions: any[] }>({ services: [], categories: [], regions: [] });
  const [form, setForm] = useState({ serviceCode: 2, categoryCode: 3, regionCode: 1, quantity: 60 });
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/services'), api('/categories'), api('/regions')])
      .then(([services, categories, regions]) => setLists({ services, categories, regions }));
  }, []);

  const set = (k: string) => (e: any) => setForm({ ...form, [k]: Number(e.target.value) });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try { setResult(await api('/calculate', { method: 'POST', body: JSON.stringify(form) })); }
    catch (err: any) { setError(err.message); }
  }

  return (
    <div>
      <h2>Calcular serviço</h2>
      <form onSubmit={submit} className="row">
        <select value={form.serviceCode} onChange={set('serviceCode')}>
          {lists.services.map(s => <option key={s._id} value={s.code}>{s.name} ({brl(s.basePrice)})</option>)}
        </select>
        <select value={form.categoryCode} onChange={set('categoryCode')}>
          {lists.categories.map(c => <option key={c._id} value={c.code}>{c.name}</option>)}
        </select>
        <select value={form.regionCode} onChange={set('regionCode')}>
          {lists.regions.map(r => <option key={r._id} value={r.code}>{r.name} (x{r.priceFactor})</option>)}
        </select>
        <input type="number" min={1} value={form.quantity} onChange={set('quantity')} />
        <button>Calcular</button>
      </form>
      {error && <p className="error">{error}</p>}

      {result && (
        <div className="card">
          <h3>Memória de cálculo</h3>
          <p>Valor base: {brl(result.basePrice)} × fator região {result.regionFactor} = <b>{brl(result.initialUnitPrice)}</b></p>
          <ol>
            {result.steps.map((s: any) => (
              <li key={s.rule} className={s.applied ? 'applied' : 'skipped'}>
                <b>{s.rule}</b> {s.name}:{' '}
                {s.applied
                  ? <>{s.type === 'discount' ? 'Desconto' : 'Acréscimo'} {s.value}{s.valueType === 'percent' ? '%' : ''} ({brl(s.amount)}): {brl(s.before)} → <b>{brl(s.after)}</b></>
                  : <i>não aplicada ({s.reason})</i>}
              </li>
            ))}
          </ol>
          <p>Valor unitário final: <b>{brl(result.finalUnitPrice)}</b></p>
          <p>Total ({result.quantity} un.): <b>{brl(result.total)}</b></p>
        </div>
      )}
    </div>
  );
}
