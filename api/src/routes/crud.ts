import { Router } from 'express';
import type { Model } from 'mongoose';
import type { ZodType } from 'zod';
import { HttpError, validate } from '../http/errors.js';
import { activeSchema } from '../validation/schemas.js';

type Options = {
  sort?: Record<string, 1 | -1>;
  createSchema: ZodType;
  updateSchema?: ZodType;
  /** Regra extra antes de salvar (ex: faixas não podem se sobrepor) */
  beforeSave?: (body: any, id?: string) => Promise<void>;
};

export function crud(model: Model<any>, opts: Options) {
  const r = Router();
  const label = model.modelName;
  const find = async (id: string) => {
    const doc = await model.findById(id);
    if (!doc) throw new HttpError(404, `${label} não encontrado(a)`);
    return doc;
  };

  r.get('/', async (_req, res) => res.json(await model.find().sort(opts.sort ?? { code: 1 })));
  r.get('/:id', async (req, res) => res.json(await find(req.params.id)));

  r.post('/', validate(opts.createSchema), async (req, res) => {
    await opts.beforeSave?.(req.body);
    res.status(201).json(await model.create(req.body));
  });

  r.put('/:id', validate(opts.updateSchema ?? opts.createSchema), async (req, res) => {
    await find(req.params.id);
    await opts.beforeSave?.(req.body, req.params.id);
    res.json(await model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }));
  });

  r.patch('/:id/active', validate(activeSchema), async (req, res) => {
    const doc = await find(req.params.id);
    // Reativar também precisa respeitar as regras (ex: faixa não pode sobrepor outra ativa)
    if (req.body.active) await opts.beforeSave?.(doc.toObject(), req.params.id);
    doc.active = req.body.active;
    res.json(await doc.save());
  });
  return r;
}
