import { Schema, model } from 'mongoose';

// Cadastros básicos: código de negócio (do PDF) + nome
const opts = { timestamps: true };

export const Service = model('Service', new Schema({
  code: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  basePrice: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
}, opts));

export const Category = model('Category', new Schema({
  code: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  active: { type: Boolean, default: true },
}, opts));

export const Region = model('Region', new Schema({
  code: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  priceFactor: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
}, opts));

export const UsageBand = model('UsageBand', new Schema({
  minQty: { type: Number, required: true, min: 1 },
  maxQty: { type: Number, default: null },        // null = "ou superior"
  surchargePct: { type: Number, required: true },
  active: { type: Boolean, default: true },
}, opts));
