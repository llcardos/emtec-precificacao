import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/user.js';
import { HttpError, validate } from '../http/errors.js';

/** Rotas do próprio usuário logado ("me"): ninguém altera dados de outra pessoa por aqui */
export const meRouter = Router();

const publicUser = (u: any) => ({ name: u.name, email: u.email, role: u.role, createdAt: u.createdAt, updatedAt: u.updatedAt });

meRouter.get('/', async (req: any, res) => {
  const u = await User.findById(req.user.sub);
  if (!u) throw new HttpError(404, 'Usuário não encontrado');
  res.json(publicUser(u));
});

meRouter.put('/', validate(z.object({ name: z.string().trim().min(2, 'Nome muito curto').max(80, 'Nome muito longo') })),
  async (req: any, res) => {
    const u = await User.findByIdAndUpdate(req.user.sub, { name: req.body.name }, { new: true });
    if (!u) throw new HttpError(404, 'Usuário não encontrado');
    res.json(publicUser(u));
  });

// Política de senha: mínimo 8, com letra e número, diferente da atual
const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual'),
  newPassword: z.string()
    .min(8, 'A nova senha deve ter pelo menos 8 caracteres')
    .max(72, 'A nova senha deve ter no máximo 72 caracteres') // limite do bcrypt
    .regex(/[A-Za-z]/, 'A nova senha deve conter ao menos uma letra')
    .regex(/\d/, 'A nova senha deve conter ao menos um número'),
}).refine(d => d.currentPassword !== d.newPassword, { message: 'A nova senha deve ser diferente da atual', path: ['newPassword'] });

meRouter.put('/password',
  rateLimit({ windowMs: 15 * 60_000, limit: 5, message: { error: 'Muitas tentativas. Aguarde 15 minutos.' } }),
  validate(passwordSchema),
  async (req: any, res) => {
    const u = await User.findById(req.user.sub).select('+passwordHash');
    if (!u) throw new HttpError(404, 'Usuário não encontrado');
    // Exigir a senha atual impede que alguém com o computador desbloqueado troque a senha
    if (!(await bcrypt.compare(req.body.currentPassword, u.passwordHash))) throw new HttpError(400, 'Senha atual incorreta');
    u.passwordHash = await bcrypt.hash(req.body.newPassword, 10);
    await u.save();
    res.json({ message: 'Senha alterada com sucesso' });
  });
