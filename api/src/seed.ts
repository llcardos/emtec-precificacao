import bcrypt from 'bcryptjs';
import 'dotenv/config';
import mongoose from 'mongoose';
import { Service, Category, Region, UsageBand } from './models/catalog.js';
import { Rule } from './models/rule.js';
import { User } from './models/user.js';

await mongoose.connect(process.env.MONGO_URL!);

// Idempotente: limpa e recria (apenas para ambiente de dev/demo)
await Promise.all([Service, Category, Region, UsageBand, Rule].map((m: any) => m.deleteMany({ User })));

await Service.insertMany([
  { code: 1, name: 'Suporte Técnico', basePrice: 100 },
  { code: 2, name: 'Consultoria', basePrice: 200 },
  { code: 3, name: 'Desenvolvimento', basePrice: 300 },
]);
await Category.insertMany([
  { code: 1, name: 'Público' }, { code: 2, name: 'Privado' }, { code: 3, name: 'Estratégico' },
]);
await Region.insertMany([
  { code: 1, name: 'Local', priceFactor: 1.0 },
  { code: 2, name: 'Regional', priceFactor: 1.1 },
  { code: 3, name: 'Nacional', priceFactor: 1.25 },
]);
await UsageBand.insertMany([
  { minQty: 1, maxQty: 10, surchargePct: 0 },
  { minQty: 11, maxQty: 50, surchargePct: 5 },
  { minQty: 51, maxQty: 100, surchargePct: 10 },
  { minQty: 101, maxQty: null, surchargePct: 20 },
]);
await Rule.insertMany([
  {
    code: 'R001', name: 'Desconto Estratégico acima de 50', priority: 10,
    conditions: [
      { field: 'categoryCode', operator: 'eq', value: 3 },
      { field: 'quantity', operator: 'gt', value: 50 },
    ],
    action: { type: 'discount', value: 5 },
  },
  {
    code: 'R002', name: 'Acréscimo Desenvolvimento Nacional', priority: 20,
    conditions: [
      { field: 'regionCode', operator: 'eq', value: 3 },
      { field: 'serviceCode', operator: 'eq', value: 3 },
    ],
    action: { type: 'surcharge', value: 15 },
  },
  {
    code: 'R003', name: 'Acréscimo quantidade 51 a 100', priority: 30, exclusiveGroup: 'FAIXA',
    conditions: [{ field: 'quantity', operator: 'between', value: [51, 100] }],
    action: { type: 'surcharge', value: 10 },
  },
]);
await User.create([
  { name: 'Administrador', email: 'admin@emtec.com', passwordHash: await bcrypt.hash('admin123', 10), role: 'admin' },
  { name: 'Operador', email: 'operador@emtec.com', passwordHash: await bcrypt.hash('operador123', 10), role: 'operator' },
]);

console.log('Seed concluído');
await mongoose.disconnect();
