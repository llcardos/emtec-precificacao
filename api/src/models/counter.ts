import { Schema, model, type Model } from 'mongoose';

/**
 * MongoDB não tem auto incremento como o MySQL. Padrão usado: coleção "counters"
 * com um documento por entidade, incrementado de forma ATÔMICA ($inc) — duas
 * requisições simultâneas nunca recebem o mesmo número.
 */
const Counter = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));

export async function nextCode(name: string, target: Model<any>) {
  // Sincroniza com o maior código existente (ex: dados vindos do seed), sem nunca voltar
  const last = await target.findOne().sort({ code: -1 }).select('code').lean<{ code?: number }>();
  await Counter.updateOne({ _id: name }, { $max: { seq: last?.code ?? 0 } }, { upsert: true });
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true });
  return c!.seq;
}
