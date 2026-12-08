import { useEffect, useState } from 'react';
import { api } from '../api';

// Tela genérica de cadastro: recebe a rota e as colunas (reaproveitada para os 4 cadastros)
type Col = { key: string; label: string; type?: 'number' | 'text' };

export function Catalog({ title, path, cols, canEdit }: { title: string; path: string; cols: Col[]; canEdit: boolean }) {
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState<any>({});
  const [error, setError] = useState('');

  const load = () => api(path).then(setItems);
  useEffect(() => { load(); setForm({}); }, [path]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const body: any = {};
    cols.forEach(c => {
      const v = form[c.key];
      body[c.key] = c.type === 'number' ? (v === '' || v == null ? null : Number(v)) : v;
    });
    try {
      await api(form._id ? `${path}/${form._id}` : path, { method: form._id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setForm({});
      load();
    } catch (err: any) { setError(err.message); }
  }

  async function toggle(i: any) {
    await api(`${path}/${i._id}/active`, { method: 'PATCH', body: JSON.stringify({ active: !i.active }) });
    load();
  }

  return (
    <div>
      <h2>{title}</h2>
      <table>
        <thead><tr>{cols.map(c => <th key={c.key}>{c.label}</th>)}<th>Status</th>{canEdit && <th></th>}</tr></thead>
        <tbody>
          {items.map(i => (
            <tr key={i._id} className={i.active ? '' : 'skipped'}>
              {cols.map(c => <td key={c.key}>{i[c.key] ?? '—'}</td>)}
              <td>{i.active ? 'Ativo' : 'Inativo'}</td>
              {canEdit && <td className="row">
                <button onClick={() => setForm(i)}>Editar</button>
                <button onClick={() => toggle(i)}>{i.active ? 'Desativar' : 'Ativar'}</button>
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
      {canEdit && (
        <form onSubmit={save} className="card row">
          {cols.map(c => (
            <input key={c.key} placeholder={c.label} type={c.type === 'number' ? 'number' : 'text'} step="any"
              value={form[c.key] ?? ''} onChange={e => setForm({ ...form, [c.key]: e.target.value })} />
          ))}
          <button>{form._id ? 'Salvar' : 'Adicionar'}</button>
          {form._id && <button type="button" className="secondary" onClick={() => setForm({})}>Cancelar</button>}
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </div>
  );
}
