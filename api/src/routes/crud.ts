import { Router } from 'express';
import type { Model } from 'mongoose';

// Fábrica de CRUD: evita repetir o mesmo código para cada cadastro
export function crud(model: Model<any>, sort: Record<string, 1 | -1> = { code: 1 }) {
  const r = Router();
  r.get('/', async (_req, res) => res.json(await model.find().sort(sort)));
  r.get('/:id', async (req, res) => {
    const doc = await model.findById(req.params.id);
    doc ? res.json(doc) : res.status(404).json({ error: 'Não encontrado' });
  });
  r.post('/', async (req, res) => res.status(201).json(await model.create(req.body)));
  r.put('/:id', async (req, res) => {
    const doc = await model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    doc ? res.json(doc) : res.status(404).json({ error: 'Não encontrado' });
  });
  r.patch('/:id/active', async (req, res) => {
    const doc = await model.findByIdAndUpdate(req.params.id, { active: !!req.body.active }, { new: true });
    doc ? res.json(doc) : res.status(404).json({ error: 'Não encontrado' });
  });
  return r;
}
