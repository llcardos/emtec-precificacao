import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { toast } from '../components/toast';

/* ---------- Vocabulário (mesma whitelist da API) ---------- */
const FIELDS: Record<string, string> = {
  categoryCode: 'Categoria', serviceCode: 'Serviço', regionCode: 'Região', quantity: 'Quantidade',
};
const OP_LABEL: Record<string, string> = {
  eq: 'igual a', neq: 'diferente de', gt: 'maior que', gte: 'maior ou igual a',
  lt: 'menor que', lte: 'menor ou igual a', between: 'entre', in: 'é um de',
};
// Operadores que fazem sentido para cada tipo de campo (evita "Categoria > 2")
const OPS_FOR: Record<string, string[]> = {
  quantity: ['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'between'],
  code: ['eq', 'neq', 'in'],
};
const opsOf = (field: string) => (field === 'quantity' ? OPS_FOR.quantity : OPS_FOR.code);
const defaultValue = (field: string, op: string) => (op === 'between' ? [1, 10] : op === 'in' ? [] : field === 'quantity' ? 1 : '');

const emptyRule = () => ({
  code: '', name: '', priority: 100, exclusiveGroup: '', stopProcessing: false, active: true,
  conditions: [{ field: 'categoryCode', operator: 'eq', value: '' }],
  action: { type: 'discount', valueType: 'percent', value: 5, applyOn: 'subtotal' },
});

type Catalogs = Record<string, { code: number; name: string }[]>;

export function Rules({ canEdit }: { canEdit: boolean }) {
  const [rules, setRules] = useState<any[]>([]);
  const [cat, setCat] = useState<Catalogs>({ serviceCode: [], categoryCode: [], regionCode: [] });
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = () => api('/rules').then(setRules).catch((e) => toast.error(e.message));
  useEffect(() => {
    load();
    Promise.all([api('/services'), api('/categories'), api('/regions')])
      .then(([s, c, r]) => setCat({ serviceCode: s, categoryCode: c, regionCode: r }))
      .catch((e) => toast.error(e.message));
  }, []);

  // Fecha o editor com ESC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setEditing(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const groups = useMemo(() => [...new Set(rules.map(r => r.exclusiveGroup).filter(Boolean).concat('FAIXA'))], [rules]);

  /* ---------- Texto legível de condições/ações ---------- */
  const nameOf = (field: string, code: number) => cat[field]?.find(i => i.code === code)?.name ?? `#${code}`;
  const valueText = (c: any) => {
    if (c.field === 'quantity') return c.operator === 'between' ? `${c.value[0]} e ${c.value[1]}` : String(c.value);
    const list = [c.value].flat().filter((v: any) => v !== '');
    return list.length ? list.map((v: number) => nameOf(c.field, Number(v))).join(', ') : '…';
  };
  const condText = (c: any) => `${FIELDS[c.field]} ${OP_LABEL[c.operator]} ${valueText(c)}`;
  const actionText = (a: any) =>
    `${a.type === 'discount' ? 'desconto' : 'acréscimo'} de ${a.valueType === 'percent' ? `${a.value}%` : `R$ ${Number(a.value).toFixed(2)}`}` +
    ` sobre o ${a.applyOn === 'base' ? 'valor inicial' : 'subtotal'}`;

  /* ---------- Ações ---------- */
  async function toggle(r: any) {
    try {
      await api(`/rules/${r._id}/active`, { method: 'PATCH', body: JSON.stringify({ active: !r.active }) });
      toast.success(`Regra ${r.code} ${r.active ? 'desativada' : 'ativada'}`);
      load();
    } catch (e: any) { toast.error(e.message); }
  }

  function openEdit(r?: any) {
    setEditing(r ? structuredClone({ ...r, exclusiveGroup: r.exclusiveGroup ?? '' }) : emptyRule());
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { _id, createdAt, updatedAt, __v, validFrom, validTo, ...rest } = editing;
    // Validação rápida no front (a API valida de novo: o front nunca é a última barreira)
    for (const [i, c] of rest.conditions.entries()) {
      const vals = [c.value].flat();
      if (!vals.length || vals.some((v: any) => v === '' || Number.isNaN(Number(v))))
        return toast.error(`Condição ${i + 1}: escolha ou informe um valor`);
    }
    const body = {
      ...rest,
      priority: Number(rest.priority),
      exclusiveGroup: rest.exclusiveGroup?.trim() || null,
      action: { ...rest.action, value: Number(rest.action.value) },
      conditions: rest.conditions.map((c: any) => ({
        ...c, value: Array.isArray(c.value) ? c.value.map(Number) : Number(c.value),
      })),
    };
    setSaving(true);
    try {
      await api(_id ? `/rules/${_id}` : '/rules', { method: _id ? 'PUT' : 'POST', body: JSON.stringify(body) });
      toast.success(_id ? `Regra ${body.code} atualizada` : `Regra ${body.code} criada`);
      setEditing(null);
      load();
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  }

  /* ---------- Helpers do editor ---------- */
  const set = (k: string, v: any) => setEditing({ ...editing, [k]: v });
  const setAction = (k: string, v: any) => setEditing({ ...editing, action: { ...editing.action, [k]: v } });
  const setCond = (i: number, patch: any) => {
    const conditions = editing.conditions.map((c: any, j: number) => (j === i ? { ...c, ...patch } : c));
    setEditing({ ...editing, conditions });
  };
  const changeField = (i: number, field: string) => setCond(i, { field, operator: opsOf(field)[0], value: defaultValue(field, opsOf(field)[0]) });
  const changeOp = (i: number, c: any, operator: string) => setCond(i, { operator, value: defaultValue(c.field, operator) });
  const toggleIn = (i: number, c: any, code: number) => {
    const list: number[] = [c.value].flat().filter((v: any) => v !== '').map(Number);
    setCond(i, { value: list.includes(code) ? list.filter(v => v !== code) : [...list, code] });
  };

  // Função comum (não componente): se fosse <ValueInput/> definido aqui dentro, o React recriaria
  // o input a cada tecla e ele perderia o foco.
  function renderValue(c: any, i: number) {
    if (c.field === 'quantity' && c.operator === 'between') return (
      <div className="range">
        <input type="number" min={1} value={c.value[0]} onChange={e => setCond(i, { value: [e.target.value, c.value[1]] })} aria-label="Mínimo" />
        <span>e</span>
        <input type="number" min={1} value={c.value[1]} onChange={e => setCond(i, { value: [c.value[0], e.target.value] })} aria-label="Máximo" />
      </div>
    );
    if (c.field === 'quantity') return <input type="number" min={0} value={c.value} onChange={e => setCond(i, { value: e.target.value })} aria-label="Quantidade" />;
    if (c.operator === 'in') return (
      <div className="chips">
        {cat[c.field].map(o => (
          <button type="button" key={o.code} className={`chip ${[c.value].flat().map(Number).includes(o.code) ? 'on' : ''}`}
            onClick={() => toggleIn(i, c, o.code)}>{o.name}</button>
        ))}
      </div>
    );
    return (
      <select value={c.value} onChange={e => setCond(i, { value: e.target.value === '' ? '' : Number(e.target.value) })} aria-label="Valor">
        <option value="">Selecione…</option>
        {cat[c.field].map(o => <option key={o.code} value={o.code}>{o.name}</option>)}
      </select>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Regras de cálculo</h2>
          <p className="muted">Avaliadas da menor para a maior prioridade. A faixa de utilização entra por último, no grupo FAIXA.</p>
        </div>
        {canEdit && <button onClick={() => openEdit()}>+ Nova regra</button>}
      </div>

      <div className="rule-list">
        {rules.map(r => (
          <article key={r._id} className={`rule-card ${r.active ? '' : 'off'}`}>
            <div className="rule-prio" title="Prioridade">{r.priority}</div>
            <div className="rule-body">
              <div className="rule-title">
                <b>{r.code}</b> {r.name}
                {r.exclusiveGroup && <span className="tag" title="Grupo exclusivo">grupo {r.exclusiveGroup}</span>}
                {r.stopProcessing && <span className="tag warn" title="Para a avaliação após aplicar">para após aplicar</span>}
              </div>
              <div className="rule-sentence">
                <span className="kw">Quando</span>{' '}
                {r.conditions.length ? r.conditions.map((c: any, i: number) => (
                  <span key={i}>{i > 0 && <span className="kw"> e </span>}<span className="cond">{condText(c)}</span></span>
                )) : <span className="cond">sempre</span>}
                {' '}<span className="kw">→</span>{' '}
                <span className={`act ${r.action.type}`}>{actionText(r.action)}</span>
              </div>
            </div>
            <div className="rule-side">
              <span className={`status ${r.active ? 'on' : 'off'}`}>{r.active ? 'Ativa' : 'Inativa'}</span>
              {canEdit && (
                <div className="rule-actions">
                  <button className="secondary" onClick={() => openEdit(r)}>Editar</button>
                  <button className="secondary" onClick={() => toggle(r)}>{r.active ? 'Desativar' : 'Ativar'}</button>
                </div>
              )}
            </div>
          </article>
        ))}
        {!rules.length && <p className="muted">Nenhuma regra cadastrada.</p>}
      </div>

      {editing && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setEditing(null)}>
          <form onSubmit={save} className="modal" role="dialog" aria-modal="true" aria-label="Editor de regra">
            <header className="modal-head">
              <div>
                <small className="eyebrow accent">{editing._id ? 'Editar regra' : 'Nova regra'}</small>
                <h3>{editing.code || 'Sem código'} {editing.name && `· ${editing.name}`}</h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Fechar">✕</button>
            </header>

            <section className="modal-section">
              <h4>Identificação</h4>
              <div className="grid-4">
                <label>Código <input value={editing.code} onChange={e => set('code', e.target.value.toUpperCase())} placeholder="R004" required /></label>
                <label className="span-2">Nome <input value={editing.name} onChange={e => set('name', e.target.value)} placeholder="Ex: Desconto clientes públicos" required /></label>
                <label title="Menor número = avaliada primeiro">Prioridade <input type="number" min={0} value={editing.priority} onChange={e => set('priority', e.target.value)} /></label>
              </div>
            </section>

            <section className="modal-section">
              <h4>Quando <span className="muted">(todas as condições precisam ser verdadeiras)</span></h4>
              {editing.conditions.map((c: any, i: number) => (
                <div className="cond-row" key={i}>
                  <span className="cond-join">{i === 0 ? 'SE' : 'E'}</span>
                  <select value={c.field} onChange={e => changeField(i, e.target.value)} aria-label="Campo">
                    {Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <select value={c.operator} onChange={e => changeOp(i, c, e.target.value)} aria-label="Operador">
                    {opsOf(c.field).map(k => <option key={k} value={k}>{OP_LABEL[k]}</option>)}
                  </select>
                  {renderValue(c, i)}
                  <button type="button" className="icon-btn danger" title="Remover condição" aria-label="Remover condição"
                    onClick={() => set('conditions', editing.conditions.filter((_: any, j: number) => j !== i))}>✕</button>
                </div>
              ))}
              <button type="button" className="link-btn"
                onClick={() => set('conditions', [...editing.conditions, { field: 'quantity', operator: 'gt', value: 1 }])}>+ Adicionar condição</button>
              {!editing.conditions.length && <p className="muted">Sem condições: a regra se aplica a todos os cálculos.</p>}
            </section>

            <section className="modal-section">
              <h4>Então</h4>
              <div className="action-row">
                <div className="segmented">
                  <button type="button" className={editing.action.type === 'discount' ? 'on' : ''} onClick={() => setAction('type', 'discount')}>− Desconto</button>
                  <button type="button" className={editing.action.type === 'surcharge' ? 'on' : ''} onClick={() => setAction('type', 'surcharge')}>+ Acréscimo</button>
                </div>
                <div className="value-unit">
                  <input type="number" step="0.01" min={0} value={editing.action.value} onChange={e => setAction('value', e.target.value)} aria-label="Valor" />
                  <select value={editing.action.valueType} onChange={e => setAction('valueType', e.target.value)} aria-label="Unidade">
                    <option value="percent">%</option><option value="fixed">R$</option>
                  </select>
                </div>
                <select value={editing.action.applyOn} onChange={e => setAction('applyOn', e.target.value)} aria-label="Aplicar sobre">
                  <option value="subtotal">sobre o subtotal (cascata)</option>
                  <option value="base">sobre o valor inicial</option>
                </select>
              </div>
            </section>

            <details className="modal-section" open={!!editing.exclusiveGroup || editing.stopProcessing}>
              <summary><h4>Conflitos (avançado)</h4></summary>
              <div className="grid-2">
                <label title="Regras do mesmo grupo não acumulam: só a de menor prioridade é aplicada">
                  Grupo exclusivo
                  <input list="groups" value={editing.exclusiveGroup ?? ''} onChange={e => set('exclusiveGroup', e.target.value.toUpperCase())} placeholder="Nenhum" />
                  <datalist id="groups">{groups.map(g => <option key={g} value={g} />)}</datalist>
                  <small className="muted">Use FAIXA para substituir o acréscimo da faixa de utilização.</small>
                </label>
                <label className="check">
                  <input type="checkbox" checked={editing.stopProcessing} onChange={e => set('stopProcessing', e.target.checked)} />
                  <span>Parar após aplicar<small className="muted">As regras seguintes não serão avaliadas.</small></span>
                </label>
              </div>
            </details>

            <div className="preview" aria-live="polite">
              <small className="eyebrow">Resumo</small>
              <p>
                <span className="kw">Quando</span>{' '}
                {editing.conditions.length ? editing.conditions.map(condText).join(' e ') : 'sempre'}{' '}
                <span className="kw">→</span> <b>{actionText(editing.action)}</b>
                {editing.exclusiveGroup ? `, sem acumular com o grupo ${editing.exclusiveGroup}` : ''}
                {editing.stopProcessing ? ', e encerra a avaliação' : ''}.
              </p>
            </div>

            <footer className="modal-foot">
              <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar regra'}</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
