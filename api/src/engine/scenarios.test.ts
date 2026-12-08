import { describe, it, expect } from 'vitest';
import { calculate, type RuleInput, type Band, type Context } from './calculate.js';

// Mesmos dados do seed (PDF)
const SERVICES: Record<number, number> = { 1: 100, 2: 200, 3: 300 };
const REGIONS: Record<number, number> = { 1: 1, 2: 1.1, 3: 1.25 };
const bands: Band[] = [
  { minQty: 1, maxQty: 10, surchargePct: 0 }, { minQty: 11, maxQty: 50, surchargePct: 5 },
  { minQty: 51, maxQty: 100, surchargePct: 10 }, { minQty: 101, maxQty: null, surchargePct: 20 },
];
const R001: RuleInput = { code: 'R001', name: 'Estratégico > 50', priority: 10, action: { type: 'discount', value: 5 },
  conditions: [{ field: 'categoryCode', operator: 'eq', value: 3 }, { field: 'quantity', operator: 'gt', value: 50 }] };
const R002: RuleInput = { code: 'R002', name: 'Dev Nacional', priority: 20, action: { type: 'surcharge', value: 15 },
  conditions: [{ field: 'regionCode', operator: 'eq', value: 3 }, { field: 'serviceCode', operator: 'eq', value: 3 }] };
const R003: RuleInput = { code: 'R003', name: 'Qtd 51-100', priority: 30, exclusiveGroup: 'FAIXA', action: { type: 'surcharge', value: 10 },
  conditions: [{ field: 'quantity', operator: 'between', value: [51, 100] }] };
const BASE = [R001, R002, R003];

/** Atalho: run(serviço, categoria, região, qtd, regras?) */
function run(s: number, c: number, r: number, q: number, rules: RuleInput[] = BASE) {
  const ctx: Context = { serviceCode: s, categoryCode: c, regionCode: r, quantity: q };
  return calculate({ ctx, basePrice: SERVICES[s]!, regionFactor: REGIONS[r]!, rules, bands });
}
const applied = (res: ReturnType<typeof run>) => res.steps.filter(s => s.applied).map(s => s.rule);

describe('Cálculos básicos', () => {
  it('1. exemplo do PDF', () => {
    const r = run(2, 3, 1, 60);
    expect(r.finalUnitPrice).toBe(209); expect(r.total).toBe(12540);
    expect(applied(r)).toEqual(['R001', 'R003']);
  });
  it('2. nenhuma regra casa', () => expect(run(1, 1, 1, 5).finalUnitPrice).toBe(100));
  it('3. faixa 11-50', () => expect(run(1, 2, 1, 20).finalUnitPrice).toBe(105));
  it('4. fator de região', () => expect(run(2, 1, 2, 1).finalUnitPrice).toBe(220));
  it('5. R002', () => expect(run(3, 2, 3, 5).finalUnitPrice).toBe(431.25));
  it('6. três regras em cascata', () => {
    const r = run(3, 3, 3, 80);
    expect(r.steps.filter(s => s.applied).map(s => s.after)).toEqual([356.25, 409.69, 450.66]);
    expect(r.total).toBe(36052.8);
  });
});

describe('Limites', () => {
  it('7. qtd 50 não entra em "> 50"', () => { const r = run(2, 3, 1, 50); expect(r.finalUnitPrice).toBe(210); expect(applied(r)).toEqual(['FAIXA']); });
  it('8. qtd 51', () => expect(run(2, 3, 1, 51).finalUnitPrice).toBe(209));
  it('9. qtd 100 (entre inclui as pontas)', () => expect(run(2, 3, 1, 100).finalUnitPrice).toBe(209));
  it('10. qtd 101 sai da R003 e cai na faixa 20%', () => {
    const r = run(2, 3, 1, 101); expect(r.finalUnitPrice).toBe(228); expect(applied(r)).toEqual(['R001', 'FAIXA']);
  });
});

describe('Parametrização', () => {
  it('11. R001 de 5% para 7%', () => {
    expect(run(2, 3, 1, 60, [{ ...R001, action: { ...R001.action, value: 7 } }, R002, R003]).finalUnitPrice).toBe(204.6);
  });
  it('12. ordem importa com valor fixo', () => {
    const R004 = (priority: number): RuleInput => ({ code: 'R004', name: 'Fixo 20', priority, conditions: [],
      action: { type: 'discount', valueType: 'fixed', value: 20 } });
    expect(run(2, 3, 1, 60, [...BASE, R004(1)]).finalUnitPrice).toBe(188.1);
    expect(run(2, 3, 1, 60, [...BASE, R004(999)]).finalUnitPrice).toBe(189);
  });
  it('12b. percentuais em cascata comutam (ordem não muda)', () => {
    expect(run(2, 3, 1, 60, [R001, R002, { ...R003, priority: 5 }]).finalUnitPrice).toBe(209);
  });
  it('13. sem a R003, a faixa assume (grupo como plano B)', () => {
    const r = run(2, 3, 1, 60, [R001, R002]);
    expect(r.finalUnitPrice).toBe(209); expect(applied(r)).toEqual(['R001', 'FAIXA']);
  });
  it('14. parar após aplicar', () => {
    const r = run(2, 3, 1, 60, [{ ...R001, stopProcessing: true }, R002, R003]);
    expect(r.finalUnitPrice).toBe(190); expect(r.steps.length).toBe(1);
  });
  it('15. aplicar sobre o valor inicial', () => {
    expect(run(2, 3, 1, 60, [R001, R002, { ...R003, action: { ...R003.action, applyOn: 'base' } }]).finalUnitPrice).toBe(210);
  });
  it('16. regra nova: Público com qtd <= 10 ganha 3%', () => {
    const nova: RuleInput = { code: 'R005', name: 'Público pequeno', priority: 40, action: { type: 'discount', value: 3 },
      conditions: [{ field: 'categoryCode', operator: 'eq', value: 1 }, { field: 'quantity', operator: 'lte', value: 10 }] };
    expect(run(1, 1, 1, 5, [...BASE, nova]).finalUnitPrice).toBe(97);
  });
  it('operadores neq e in', () => {
    const r: RuleInput = { code: 'R006', name: 'Não-local em Suporte/Consultoria', priority: 50, action: { type: 'surcharge', value: 10 },
      conditions: [{ field: 'regionCode', operator: 'neq', value: 1 }, { field: 'serviceCode', operator: 'in', value: [1, 2] }] };
    expect(run(1, 1, 2, 1, [r]).finalUnitPrice).toBe(121);   // 110 + 10%
    expect(run(1, 1, 1, 1, [r]).finalUnitPrice).toBe(100);   // Local: não aplica
    expect(run(3, 1, 2, 1, [r]).finalUnitPrice).toBe(330);   // Serviço 3: não aplica
  });
});
