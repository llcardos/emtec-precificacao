import { z } from 'zod';

// Mensagens padrão do Zod em português (ex: campo obrigatório ausente)
z.config(z.locales.pt());
import { FIELDS, OPERATORS } from '../models/rule.js';

const code = z.number({ error: 'Código deve ser numérico' }).int('Código deve ser inteiro').positive('Código deve ser positivo');
const name = z.string().trim().min(1, 'Nome é obrigatório').max(100, 'Nome muito longo');
const active = z.boolean().optional();

export const serviceSchema = z.object({ name, active,
  basePrice: z.number({ error: 'Valor base deve ser numérico' }).min(0, 'Valor base não pode ser negativo') });

export const categorySchema = z.object({ name, active });

export const regionSchema = z.object({ name, active,
  priceFactor: z.number({ error: 'Fator deve ser numérico' }).positive('Fator deve ser maior que zero').max(10, 'Fator muito alto') });

export const usageBandSchema = z.object({
  minQty: z.number().int().min(1, 'Quantidade inicial mínima é 1'),
  maxQty: z.number().int().nullable(),
  surchargePct: z.number().min(0, 'Acréscimo não pode ser negativo').max(1000),
  active,
}).refine(b => b.maxQty == null || b.maxQty >= b.minQty,
  { message: 'Quantidade final deve ser maior ou igual à inicial', path: ['maxQty'] });

// Condição: o formato do valor depende do operador
const condition = z.object({
  field: z.enum(FIELDS, { error: 'Campo inválido' }),
  operator: z.enum(OPERATORS, { error: 'Operador inválido' }),
  value: z.union([z.number(), z.array(z.number())], { error: 'Valor deve ser número ou lista de números' }),
}).superRefine((c, ctx) => {
  const arr = Array.isArray(c.value) ? c.value : null;
  const isArr = arr !== null;
  if (c.operator === 'between') {
    if (!arr || arr.length !== 2) ctx.addIssue({ code: 'custom', path: ['value'], message: '"entre" exige [mínimo, máximo]' });
    else if (arr[0]! > arr[1]!) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Mínimo maior que o máximo' });
  } else if (c.operator === 'in') {
    if (!arr || arr.length === 0) ctx.addIssue({ code: 'custom', path: ['value'], message: '"em" exige uma lista com ao menos 1 valor' });
  } else if (isArr) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: `Operador "${c.operator}" exige um único número` });
  }
});

export const ruleSchema = z.object({
  code: z.string().trim().min(1, 'Código é obrigatório').max(20),
  name,
  priority: z.number().int('Prioridade deve ser inteira').min(0).max(9999),
  conditions: z.array(condition).max(20, 'Máximo de 20 condições'),
  action: z.object({
    type: z.enum(['discount', 'surcharge'], { error: 'Tipo deve ser desconto ou acréscimo' }),
    valueType: z.enum(['percent', 'fixed']).default('percent'),
    value: z.number({ error: 'Valor da ação deve ser numérico' }).min(0, 'Valor não pode ser negativo'),
    applyOn: z.enum(['subtotal', 'base']).default('subtotal'),
  }).refine(a => !(a.valueType === 'percent' && a.type === 'discount' && a.value > 100),
    { message: 'Desconto percentual não pode passar de 100%', path: ['value'] }),
  exclusiveGroup: z.string().trim().max(30).nullable().optional(),
  stopProcessing: z.boolean().optional(),
  active,
});

export const activeSchema = z.object({ active: z.boolean({ error: 'Informe active: true ou false' }) });

export const calculateSchema = z.object({
  serviceCode: code, categoryCode: code, regionCode: code,
  quantity: z.number({ error: 'Quantidade deve ser numérica' }).int('Quantidade deve ser inteira')
    .min(1, 'Quantidade mínima é 1').max(1_000_000, 'Quantidade muito alta'),
});
