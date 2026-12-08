import { randomUUID } from 'node:crypto';
import { ZodError, type ZodType } from 'zod';

/** Erro de negócio com status HTTP explícito. Ex: throw new HttpError(404, 'Serviço não encontrado') */
export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) { super(message); }
}

/** Transforma issues do Zod em [{ field, message }] legível para o front */
const formatZod = (e: ZodError) => e.issues.map(i => ({ field: i.path.join('.') || '(corpo)', message: i.message }));

/** Middleware de validação: aceita só os campos do schema (bloqueia mass assignment) */
export const validate = (schema: ZodType) => (req: any, _res: any, next: any) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return next(new HttpError(400, 'Dados inválidos', formatZod(parsed.error)));
  req.body = parsed.data;
  next();
};

/** Nomes amigáveis dos campos, usados nas mensagens de duplicidade */
const LABELS: Record<string, string> = {
  code: 'código', name: 'nome', email: 'e-mail', minQty: 'quantidade inicial',
};

/** Gera um id por requisição: aparece no log e na resposta de erro 500 (facilita o suporte) */
export function requestId(req: any, res: any, next: any) {
  req.id = randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}

export function notFound(req: any, _res: any, next: any) {
  next(new HttpError(404, `Rota não encontrada: ${req.method} ${req.originalUrl}`));
}

/** Tratador final: traduz cada tipo de erro conhecido para um status/mensagem adequado */
export function errorHandler(err: any, req: any, res: any, _next: any) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err instanceof ZodError) return res.status(400).json({ error: 'Dados inválidos', details: formatZod(err) });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido no corpo da requisição' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Requisição muito grande' });
  if (err?.name === 'CastError') return res.status(400).json({ error: `Identificador inválido: ${err.value}` });
  if (err?.name === 'ValidationError') {
    // Mensagens do Mongoose vêm em inglês: devolvemos uma genérica em português por campo
    const details = Object.values(err.errors).map((e: any) => ({ field: e.path, message: `Valor inválido para ${LABELS[e.path] ?? e.path}` }));
    return res.status(400).json({ error: 'Dados inválidos', details });
  }
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'campo';
    return res.status(409).json({ error: `Já existe um registro com ${LABELS[field] ?? field} "${err.keyValue?.[field]}"` });
  }
  // Inesperado: loga tudo no servidor, mas não vaza detalhes internos para o cliente
  console.error(`[${req.id}]`, err);
  res.status(500).json({ error: 'Erro interno. Informe o código ao suporte.', requestId: req.id });
}
