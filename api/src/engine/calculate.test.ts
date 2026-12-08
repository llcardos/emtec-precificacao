import { describe, it, expect } from 'vitest';
import { calculate, type RuleInput, type Band } from './calculate.js';

const bands: Band[] = [
  { minQty: 1, maxQty: 10, surchargePct: 0 }, { minQty: 11, maxQty: 50, surchargePct: 5 },
  { minQty: 51, maxQty: 100, surchargePct: 10 }, { minQty: 101, maxQty: null, surchargePct: 20 },
];
const rules = (r1Pct = 5): RuleInput[] => [
  { code: 'R001', name: 'Estratégico > 50', priority: 10, action: { type: 'discount', value: r1Pct },
    conditions: [{ field: 'categoryCode', operator: 'eq', value: 3 }, { field: 'quantity', operator: 'gt', value: 50 }] },
  { code: 'R002', name: 'Dev Nacional', priority: 20, action: { type: 'surcharge', value: 15 },
    conditions: [{ field: 'regionCode', operator: 'eq', value: 3 }, { field: 'serviceCode', operator: 'eq', value: 3 }] },
  { code: 'R003', name: 'Qtd 51-100', priority: 30, exclusiveGroup: 'FAIXA', action: { type: 'surcharge', value: 10 },
    conditions: [{ field: 'quantity', operator: 'between', value: [51, 100] }] },
];

describe('motor de cálculo', () => {
  it('reproduz o exemplo do PDF: 200 → 190 → 209', () => {
    const r = calculate({ ctx: { serviceCode: 2, categoryCode: 3, regionCode: 1, quantity: 60 },
      basePrice: 200, regionFactor: 1, rules: rules(), bands });
    expect(r.steps.filter(s => s.applied).map(s => s.after)).toEqual([190, 209]);
    expect(r.finalUnitPrice).toBe(209);
    expect(r.steps.find(s => s.rule === 'FAIXA')?.applied).toBe(false); // sem dupla contagem
  });

  it('alterar desconto de 5% para 7% muda o resultado sem mudar código', () => {
    const r = calculate({ ctx: { serviceCode: 2, categoryCode: 3, regionCode: 1, quantity: 60 },
      basePrice: 200, regionFactor: 1, rules: rules(7), bands });
    expect(r.finalUnitPrice).toBe(204.6); // 200 → 186 → 204,60
  });

  it('aplica a faixa quando nenhuma regra do grupo FAIXA casa', () => {
    const r = calculate({ ctx: { serviceCode: 2, categoryCode: 1, regionCode: 1, quantity: 20 },
      basePrice: 200, regionFactor: 1, rules: rules(), bands });
    expect(r.finalUnitPrice).toBe(210);
  });

  it('aplica fator de região e Regra 2', () => {
    const r = calculate({ ctx: { serviceCode: 3, categoryCode: 2, regionCode: 3, quantity: 5 },
      basePrice: 300, regionFactor: 1.25, rules: rules(), bands });
    expect(r.initialUnitPrice).toBe(375);
    expect(r.finalUnitPrice).toBe(431.25);
  });

  it('nunca gera preço negativo com descontos acumulados', () => {
    const big: RuleInput = { code: 'X', name: 'Desconto fixo enorme', priority: 1, conditions: [],
      action: { type: 'discount', valueType: 'fixed', value: 99999 } };
    const r = calculate({ ctx: { serviceCode: 1, categoryCode: 1, regionCode: 1, quantity: 1 },
      basePrice: 100, regionFactor: 1, rules: [big], bands: [] });
    expect(r.finalUnitPrice).toBe(0);
  });

  it('ignora condição malformada sem quebrar o cálculo', () => {
    const bad: RuleInput = { code: 'BAD', name: 'Malformada', priority: 1,
      conditions: [{ field: 'quantity', operator: 'between', value: 50 }], action: { type: 'discount', value: 10 } };
    const r = calculate({ ctx: { serviceCode: 1, categoryCode: 1, regionCode: 1, quantity: 60 },
      basePrice: 100, regionFactor: 1, rules: [bad], bands: [] });
    expect(r.finalUnitPrice).toBe(100);
    expect(r.steps[0].applied).toBe(false);
  });
});
