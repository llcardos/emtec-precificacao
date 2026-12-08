import { Schema, model } from 'mongoose';

// Campos que uma condição pode avaliar (contexto do cálculo)
export const FIELDS = ['serviceCode', 'categoryCode', 'regionCode', 'quantity'] as const;
export const OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'in'] as const;

const ConditionSchema = new Schema({
  field: { type: String, enum: FIELDS, required: true },
  operator: { type: String, enum: OPERATORS, required: true },
  value: { type: Schema.Types.Mixed, required: true }, // número, [min,max] ou lista
}, { _id: false });

const ActionSchema = new Schema({
  type: { type: String, enum: ['discount', 'surcharge'], required: true },
  valueType: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
  value: { type: Number, required: true, min: 0 },
  applyOn: { type: String, enum: ['subtotal', 'base'], default: 'subtotal' }, // cascata ou sobre o base
}, { _id: false });

const RuleSchema = new Schema({
  code: { type: String, required: true, unique: true }, // ex: "R001"
  name: { type: String, required: true },
  conditions: { type: [ConditionSchema], default: [] }, // todas precisam ser verdadeiras (AND)
  action: { type: ActionSchema, required: true },
  priority: { type: Number, required: true },          // menor executa primeiro
  exclusiveGroup: { type: String, default: null },     // no mesmo grupo, só a 1ª aplica
  stopProcessing: { type: Boolean, default: false },   // encerra avaliação após aplicar
  active: { type: Boolean, default: true },
  validFrom: { type: Date, default: null },
  validTo: { type: Date, default: null },
}, { timestamps: true });

// Índice para a consulta do motor: regras ativas, ordenadas por prioridade
RuleSchema.index({ active: 1, priority: 1 });

export const Rule = model('Rule', RuleSchema);
