export type Context = { serviceCode: number; categoryCode: number; regionCode: number; quantity: number };
type Condition = { field: keyof Context; operator: string; value: any };
type Action = { type: 'discount' | 'surcharge'; valueType?: 'percent' | 'fixed'; value: number; applyOn?: 'subtotal' | 'base' };
export type RuleInput = {
  code: string; name: string; priority: number; conditions: Condition[]; action: Action;
  exclusiveGroup?: string | null; stopProcessing?: boolean;
};
export type Band = { minQty: number; maxQty: number | null; surchargePct: number };

const round = (n: number) => Math.round(n * 100) / 100;

// Cada operador é uma função: adicionar um novo = adicionar uma linha aqui
const OPS: Record<string, (a: number, b: any) => boolean> = {
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  between: (a, v) => Array.isArray(v) && a >= v[0] && a <= v[1],
  in: (a, v) => Array.isArray(v) && v.includes(a),
};

// Regra malformada (ex: dado antigo no banco) não derruba o cálculo: a condição só não casa
const matches = (c: Condition, ctx: Context) => {
  try { return OPS[c.operator]?.(ctx[c.field], c.value) ?? false; } catch { return false; }
};

export function calculate(input: {
  ctx: Context; basePrice: number; regionFactor: number; rules: RuleInput[]; bands: Band[];
}) {
  const { ctx, basePrice, regionFactor } = input;
  const initial = round(basePrice * regionFactor);
  let subtotal = initial;
  const steps: any[] = [];
  const usedGroups = new Set<string>();

  // Faixa de utilização vira uma regra implícita do grupo FAIXA (menor precedência)
  const band = input.bands.find(b => ctx.quantity >= b.minQty && (b.maxQty == null || ctx.quantity <= b.maxQty));
  const all: RuleInput[] = [...input.rules];
  if (band) all.push({
    code: 'FAIXA', name: `Faixa ${band.minQty}–${band.maxQty ?? '∞'}`, priority: 1000, exclusiveGroup: 'FAIXA',
    conditions: [], action: { type: 'surcharge', value: band.surchargePct },
  });
  all.sort((a, b) => a.priority - b.priority);

  for (const rule of all) {
    if (!rule.conditions.every(c => matches(c, ctx))) {
      steps.push({ rule: rule.code, name: rule.name, applied: false, reason: 'Condições não atendidas' });
      continue;
    }
    if (rule.exclusiveGroup && usedGroups.has(rule.exclusiveGroup)) {
      steps.push({ rule: rule.code, name: rule.name, applied: false, reason: `Grupo ${rule.exclusiveGroup} já aplicado` });
      continue;
    }
    const { type, valueType = 'percent', value, applyOn = 'subtotal' } = rule.action;
    const ref = applyOn === 'base' ? initial : subtotal;
    const amount = round(valueType === 'percent' ? ref * value / 100 : value);
    const before = subtotal;
    // Preço nunca fica negativo, mesmo com descontos acumulados
    subtotal = Math.max(0, round(type === 'discount' ? subtotal - amount : subtotal + amount));
    if (rule.exclusiveGroup) usedGroups.add(rule.exclusiveGroup);
    steps.push({ rule: rule.code, name: rule.name, applied: true, type, valueType, value, amount, before, after: subtotal });
    if (rule.stopProcessing) break;
  }

  return {
    basePrice, regionFactor, initialUnitPrice: initial, steps,
    finalUnitPrice: subtotal, quantity: ctx.quantity, total: round(subtotal * ctx.quantity),
  };
}
