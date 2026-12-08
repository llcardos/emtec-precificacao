import { Router } from 'express';
import { z } from 'zod';
import { Service, Region, UsageBand } from '../models/catalog.js';
import { Rule } from '../models/rule.js';
import { calculate } from '../engine/calculate.js';

const input = z.object({
  serviceCode: z.number().int(), categoryCode: z.number().int(),
  regionCode: z.number().int(), quantity: z.number().int().min(1),
});

export const calculateRouter = Router();
calculateRouter.post('/', async (req, res) => {
  const parsed = input.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Dados inválidos', details: parsed.error.issues });
  const ctx = parsed.data;

  const now = new Date();
  // Consultas em paralelo; regras já vêm filtradas (ativas + vigentes) e ordenadas pelo índice
  const [service, region, bands, rules] = await Promise.all([
    Service.findOne({ code: ctx.serviceCode, active: true }).lean(),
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
  if (!service || !region) return res.status(404).json({ error: 'Serviço ou região não encontrados' });

  res.json(calculate({
    ctx, basePrice: service.basePrice, regionFactor: region.priceFactor, bands: bands as any, rules: rules as any,
  }));
});
