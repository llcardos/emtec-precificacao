import { Router } from 'express';
import { Service, Category, Region, UsageBand } from '../models/catalog.js';
import { Rule } from '../models/rule.js';
import { calculate } from '../engine/calculate.js';
import { HttpError, validate } from '../http/errors.js';
import { calculateSchema } from '../validation/schemas.js';

export const calculateRouter = Router();
calculateRouter.post('/', validate(calculateSchema), async (req, res) => {
  const ctx = req.body;
  const now = new Date();
  const [service, category, region, bands, rules] = await Promise.all([
    Service.findOne({ code: ctx.serviceCode, active: true }).lean(),
    Category.findOne({ code: ctx.categoryCode, active: true }).lean(),
    Region.findOne({ code: ctx.regionCode, active: true }).lean(),
    UsageBand.find({ active: true }).lean(),
    Rule.find({
      active: true,
      $and: [
        { $or: [{ validFrom: null }, { validFrom: { $lte: now } }] },
        { $or: [{ validTo: null }, { validTo: { $gte: now } }] },
      ],
    }).sort({ priority: 1 }).lean(),
  ]);
  // Mensagem específica para cada cadastro ausente/inativo
  if (!service) throw new HttpError(404, `Serviço ${ctx.serviceCode} não encontrado ou inativo`);
  if (!category) throw new HttpError(404, `Categoria ${ctx.categoryCode} não encontrada ou inativa`);
  if (!region) throw new HttpError(404, `Região ${ctx.regionCode} não encontrada ou inativa`);

  res.json(calculate({
    ctx, basePrice: Number(service.basePrice), regionFactor: Number(region.priceFactor), bands: bands as any, rules: rules as any,
  }));
});
