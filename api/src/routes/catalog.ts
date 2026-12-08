import { Service, Category, Region, UsageBand } from '../models/catalog.js';
import { serviceSchema, categorySchema, regionSchema, usageBandSchema } from '../validation/schemas.js';
import { HttpError } from '../http/errors.js';
import { crud } from './crud.js';

export const servicesRouter = crud(Service, { createSchema: serviceSchema });
export const categoriesRouter = crud(Category, { createSchema: categorySchema });
export const regionsRouter = crud(Region, { createSchema: regionSchema });

// Faixas: não podem se sobrepor, senão o cálculo fica ambíguo
export const usageBandsRouter = crud(UsageBand, {
  sort: { minQty: 1 },
  createSchema: usageBandSchema,
  beforeSave: async (b, id) => {
    const overlap = await UsageBand.findOne({
      ...(id ? { _id: { $ne: id } } : {}),
      active: true,
      minQty: { $lte: b.maxQty ?? Number.MAX_SAFE_INTEGER },
      $or: [{ maxQty: null }, { maxQty: { $gte: b.minQty } }],
    });
    if (overlap) throw new HttpError(409, `Faixa sobrepõe a faixa ${overlap.minQty}–${overlap.maxQty ?? '∞'}`);
  },
});
