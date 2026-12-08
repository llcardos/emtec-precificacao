import { useEffect, useState } from 'react';
import { api } from '../api';

// Rótulos em português para os valores técnicos (mesma whitelist do backend)
const FIELDS: Record<string, string> = {
  serviceCode: 'Serviço', categoryCode: 'Categoria', regionCode: 'Região', quantity: 'Quantidade',
};
const OPERATORS: Record<string, string> = {
  eq: '=', neq: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤', between: 'entre', in: 'em (lista)',
};

const empty = () => ({
  code: '', name: '', priority: 100, exclusiveGroup: '', stopProcessing: false, active: true,
  conditions: [{ field: 'quantity', operator: 'gt', value: '' }],
  action: { type: 'discount', valueType: 'percent', value: 0, applyOn: 'subtotal' },
});

// Converte o texto digitado: "51,100" -> [51,100]; "3" -> 3
const parseValue = (op: string, v: any) =>
  op === 'between' || op === 'in' ? String(v).split(',').map(Number) : Number(v);
const showValue = (v: any) => (Array.isArray(v) ? v.join(',') : v);

export function Rules({ canEdit }: { canEdit: boolean }) {
  const [rules, setRules] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [error, setError] = useState('');

  const load = () => api('/rules').then(setRules);
  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const { _id, createdAt, updatedAt, __v, validFrom, validTo, ...rest } = editing;
    const body = {
      ...rest,
      priority: Number(rest.priority),
      exclusiveGroup: rest.exclusiveGroup || null,
      action: { ...rest.action, value: Number(rest.action.value) },
      conditions: rest.conditions.map((c: any) => ({ ...c, value: parseValue(c.operator, c.value) })),
    };
    try {
      await api(_id ? `/rules/${_id}` : '/rules', { method: _id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setEditing(null);
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function toggle(r: any) {
    await api(`/rules/${r._id}/active`, { method: 'PATCH', body: JSON.stringify({ active: !r.active }) });
    load();
  }

  const setCond = (i: number, k: string, v: any) => {
    const conditions = [...editing.conditions];
    conditions[i] = { ...conditions[i], [k]: v };
    setEditing({ ...editing, conditions });
  };
  const setAction = (k: string, v: any) => setEditing({ ...editing, action: { ...editing.action, [k]: v } });

  return (
    <div>
      <div className="row">
        <h2>Regras de cálculo</h2>
        {canEdit && <button onClick={() => setEditing(empty())}>+ Nova regra</button>}
      </div>

      <table>
        <thead><tr><th>Prior.</th><th>Código</th><th>Nome</th><th>Condições</th><th>Ação</th><th>Grupo</th><th>Status</th>{canEdit && <th></th>}</tr></thead>
        <tbody>
          {rules.map(r => (
            <tr key={r._id} className={r.active ? '' : 'skipped'}>
              <td>{r.priority}</td>
              <td>{r.code}</td>
              <td>{r.name}</td>
              <td>{r.conditions.map((c: any) => `${FIELDS[c.field]} ${OPERATORS[c.operator]} ${showValue(c.value)}`).join(' E ')}</td>
              <td>{r.action.type === 'discount' ? '−' : '+'}{r.action.value}{r.action.valueType === 'percent' ? '%' : ' R$'}</td>
              <td>{r.exclusiveGroup ?? '—'}</td>
              <td>{r.active ? 'Ativa' : 'Inativa'}</td>
              {canEdit && <td className="row">
                <button onClick={() => setEditing({ ...r, conditions: r.conditions.map((c: any) => ({ ...c, value: showValue(c.value) })) })}>Editar</button>
                <button onClick={() => toggle(r)}>{r.active ? 'Desativar' : 'Ativar'}</button>
              </td>}
            </tr>
          ))}
        </tbody>
      </table>

      {editing && (
        <form onSubmit={save} className="card form">
          <h3>{editing._id ? `Editar ${editing.code}` : 'Nova regra'}</h3>
          <div className="row">
            <label>Código <input value={editing.code} onChange={e => setEditing({ ...editing, code: e.target.value })} required /></label>
            <label>Nome <input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} required /></label>
            <label>Prioridade <input type="number" value={editing.priority} onChange={e => setEditing({ ...editing, priority: e.target.value })} /></label>
            <label>Grupo exclusivo <input value={editing.exclusiveGroup ?? ''} placeholder="ex: FAIXA" onChange={e => setEditing({ ...editing, exclusiveGroup: e.target.value })} /></label>
            <label><input type="checkbox" checked={editing.stopProcessing} onChange={e => setEditing({ ...editing, stopProcessing: e.target.checked })} /> Parar após aplicar</label>
          </div>

          <h4>Quando (todas as condições)</h4>
          {editing.conditions.map((c: any, i: number) => (
            <div className="row" key={i}>
              <select value={c.field} onChange={e => setCond(i, 'field', e.target.value)}>
                {Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <select value={c.operator} onChange={e => setCond(i, 'operator', e.target.value)}>
                {Object.entries(OPERATORS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <input value={c.value} placeholder={c.operator === 'between' ? 'mín,máx' : c.operator === 'in' ? '1,2,3' : 'valor'}
                onChange={e => setCond(i, 'value', e.target.value)} required />
              <button type="button" onClick={() => setEditing({ ...editing, conditions: editing.conditions.filter((_: any, j: number) => j !== i) })}>Remover</button>
            </div>
          ))}
          <button type="button" onClick={() => setEditing({ ...editing, conditions: [...editing.conditions, { field: 'quantity', operator: 'gt', value: '' }] })}>+ Condição</button>

          <h4>Aplicar</h4>
          <div className="row">
            <select value={editing.action.type} onChange={e => setAction('type', e.target.value)}>
              <option value="discount">Desconto</option><option value="surcharge">Acréscimo</option>
            </select>
            <input type="number" step="0.01" value={editing.action.value} onChange={e => setAction('value', e.target.value)} />
            <select value={editing.action.valueType} onChange={e => setAction('valueType', e.target.value)}>
              <option value="percent">%</option><option value="fixed">R$ fixo</option>
            </select>
            <select value={editing.action.applyOn} onChange={e => setAction('applyOn', e.target.value)}>
              <option value="subtotal">sobre o subtotal (cascata)</option><option value="base">sobre o valor inicial</option>
            </select>
          </div>

          {error && <p className="error">{error}</p>}
          <div className="row">
            <button>Salvar</button>
            <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}
