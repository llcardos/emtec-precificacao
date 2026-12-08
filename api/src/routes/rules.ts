import { Router } from 'express';
import { z } from 'zod';
import { Rule, FIELDS, OPERATORS } from '../models/rule.js';
import { crud } from './crud.js';

// Validação de entrada (equivalente a um FormRequest do Laravel)
export const ruleSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  priority: z.number().int(),
  conditions: z.array(z.object({
    field: z.enum(FIELDS),
    operator: z.enum(OPERATORS),
    value: z.union([z.number(), z.array(z.number())]),
  })),
  action: z.object({
    type: z.enum(['discount', 'surcharge']),
    valueType: z.enum(['percent', 'fixed']).default('percent'),
    value: z.number().min(0),
    applyOn: z.enum(['subtotal', 'base']).default('subtotal'),
  }),
  exclusiveGroup: z.string().nullable().optional(),
  stopProcessing: z.boolean().optional(),
  active: z.boolean().optional(),
});

const validate = (partial = false) => (req: any, res: any, next: any) => {
  const parsed = (partial ? ruleSchema.partial() : ruleSchema).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados inválidos', details: parsed.error.issues });
  req.body = parsed.data;
  next();
};

const base = crud(Rule, { priority: 1 });
export const rulesRouter = Router();
rulesRouter.post('/', validate());
rulesRouter.put('/:id', validate(true));
rulesRouter.use('/', base);
