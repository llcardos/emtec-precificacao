import { useEffect, useState } from 'react';
import { api } from '../api';
import { toast } from '../components/toast';

/** Definição de coluna: a mesma tela serve Serviços, Categorias, Regiões e Faixas */
export type Col = {
  key: string; label: string; type?: 'number' | 'text'; readOnly?: boolean;
  format?: 'money' | 'factor' | 'pct' | 'qty'; placeholder?: string; hint?: string; optional?: boolean;
};

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function show(col: Col, v: any) {
  if (v == null || v === '') return col.format === 'qty' ? 'sem limite' : '—';
  switch (col.format) {
    case 'money': return brl(Number(v));
    case 'factor': return `× ${Number(v).toLocaleString('pt-BR')}`;
    case 'pct': return `${Number(v).toLocaleString('pt-BR')}%`;
    default: return String(v);
  }
}

type Props = { title: string; subtitle?: string; singular: string; path: string; cols: Col[]; canEdit: boolean;
  titleOf?: (item: any) => string };

export function Catalog({ title, subtitle, singular, path, cols, canEdit, titleOf }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = () => api(path).then(setItems).catch((e) => toast.error(e.message));
  useEffect(() => { load(); setEditing(null); }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setEditing(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const codeCol = cols.find(c => c.readOnly);
  const nameCol = cols.find(c => c.key === 'name');
  const detailCols = cols.filter(c => c !== codeCol && c !== nameCol);
  const formCols = cols.filter(c => !c.readOnly);
  const heading = (i: any) => titleOf?.(i) ?? i[nameCol?.key ?? ''] ?? '';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body: any = {};
    for (const c of formCols) {
      const v = editing[c.key];
      if (c.type === 'number') {
        if (v === '' || v == null) {
          if (!c.optional) return toast.error(`Informe ${c.label.toLowerCase()}`);
          body[c.key] = null;
        } else body[c.key] = Number(v);
      } else body[c.key] = (v ?? '').trim();
    }
    setSaving(true);
    try {
      await api(editing._id ? `${path}/${editing._id}` : path, { method: editing._id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      toast.success(editing._id ? 'Alterações salvas' : `${singular} criado(a)`);
      setEditing(null);
      load();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  }

  async function toggle(i: any) {
    try {
      await api(`${path}/${i._id}/active`, { method: 'PATCH', body: JSON.stringify({ active: !i.active }) });
      toast.success(`${heading(i)} ${i.active ? 'desativado(a)' : 'ativado(a)'}`);
      load();
    } catch (err: any) { toast.error(err.message); }
  }

  const blank = () => Object.fromEntries(formCols.map(c => [c.key, '']));

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {canEdit && <button onClick={() => setEditing(blank())}>+ Novo</button>}
      </div>

      <div className="rule-list">
        {items.map(i => (
          <article key={i._id} className={`rule-card ${i.active ? '' : 'off'}`}>
            <div className="rule-prio" title={codeCol ? 'Código' : ''}>{codeCol ? i[codeCol.key] : '#'}</div>
            <div className="rule-body">
              <div className="rule-title"><b>{heading(i)}</b></div>
              <div className="rule-sentence">
                {detailCols.map(c => (
                  <span key={c.key} className="detail"><span className="kw">{c.label}</span> <span className="cond">{show(c, i[c.key])}</span></span>
                ))}
              </div>
            </div>
            <div className="rule-side">
              <span className={`status ${i.active ? 'on' : 'off'}`}>{i.active ? 'Ativo' : 'Inativo'}</span>
              {canEdit && (
                <div className="rule-actions">
                  <button className="secondary" onClick={() => setEditing({ ...i })}>Editar</button>
                  <button className="secondary" onClick={() => toggle(i)}>{i.active ? 'Desativar' : 'Ativar'}</button>
                </div>
              )}
            </div>
          </article>
        ))}
        {!items.length && <p className="muted">Nenhum registro cadastrado.</p>}
      </div>

      {editing && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setEditing(null)}>
          <form onSubmit={save} className="modal narrow" role="dialog" aria-modal="true" aria-label={`Editar ${singular}`}>
            <header className="modal-head">
              <div>
                <small className="eyebrow accent">{editing._id ? `Editar ${singular.toLowerCase()}` : `Novo(a) ${singular.toLowerCase()}`}</small>
                <h3>{editing._id ? heading(editing) : title}</h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Fechar">✕</button>
            </header>
            <section className="modal-section">
              {editing._id && codeCol && (
                <p className="muted">Código <b className="accent">{editing[codeCol.key]}</b> · gerado automaticamente e usado nas regras.</p>
              )}
              <div className="form-grid">
                {formCols.map((c, idx) => (
                  <label key={c.key}>
                    {c.label}
                    <div className={c.format ? `affix ${c.format}` : ''}>
                      <input autoFocus={idx === 0} type={c.type === 'number' ? 'number' : 'text'} step="any"
                        placeholder={c.placeholder ?? ''} value={editing[c.key] ?? ''}
                        onChange={e => setEditing({ ...editing, [c.key]: e.target.value })} />
                    </div>
                    {c.hint && <small className="muted">{c.hint}</small>}
                  </label>
                ))}
              </div>
            </section>
            <footer className="modal-foot">
              <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
