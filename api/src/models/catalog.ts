import { Schema, model } from 'mongoose';
import { nextCode } from './counter.js';

const opts = { timestamps: true };

// Código gerado pelo sistema na criação e imutável depois (as regras referenciam esse código)
function autoCode(schema: Schema, name: string) {
  schema.pre('validate', async function () {
    if (this.isNew && this.get('code') == null) this.set('code', await nextCode(name, this.constructor as any));
  });
  return schema;
}
const codeField = { type: Number, required: true, unique: true, immutable: true };

const ServiceSchema = autoCode(new Schema({
  code: codeField,
  name: { type: String, required: true },
  basePrice: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
}, opts), 'services');

const CategorySchema = autoCode(new Schema({
  code: codeField,
  name: { type: String, required: true, unique: true },
  active: { type: Boolean, default: true },
}, opts), 'categories');

const RegionSchema = autoCode(new Schema({
  code: codeField,
  name: { type: String, required: true, unique: true },
  priceFactor: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
}, opts), 'regions');

ServiceSchema.index({ name: 1 }, { unique: true });

export const Service = model('Service', ServiceSchema);
export const Category = model('Category', CategorySchema);
export const Region = model('Region', RegionSchema);

export const UsageBand = model('UsageBand', new Schema({
  minQty: { type: Number, required: true, min: 1 },
  maxQty: { type: Number, default: null },        // null = "ou superior"
  surchargePct: { type: Number, required: true },
  active: { type: Boolean, default: true },
}, opts));
