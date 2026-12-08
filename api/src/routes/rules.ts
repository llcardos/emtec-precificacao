import { Rule } from '../models/rule.js';
import { ruleSchema } from '../validation/schemas.js';
import { crud } from './crud.js';

// POST exige a regra completa; PUT aceita parcial (ex: só mudar o valor da ação)
export const rulesRouter = crud(Rule, { sort: { priority: 1 }, createSchema: ruleSchema, updateSchema: ruleSchema.partial() });
