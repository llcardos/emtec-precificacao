import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { randomUUID, randomInt } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { User } from './models/user.js';

const secret = () => process.env.JWT_SECRET!;

// Exige token válido em todas as rotas protegidas
export function authenticate(req: any, res: any, next: any) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Não autenticado' });
  try {
    req.user = jwt.verify(token, secret());
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

// Leitura liberada para qualquer logado; escrita só para admin
export function adminForWrites(req: any, res: any, next: any) {
  if (req.method === 'GET' || req.user?.role === 'admin') return next();
  res.status(403).json({ error: 'Sem permissão' });
}

/**
 * Captcha matemático: a RESPOSTA fica só no servidor (o front recebe apenas a pergunta e um id).
 * Uso único e expira em 5 min. Em produção com várias instâncias, isso iria para o Redis.
 */
const captchas = new Map<string, { answer: number; expires: number }>();
function checkCaptcha(id: unknown, answer: unknown) {
  const c = captchas.get(String(id));
  captchas.delete(String(id)); // uso único: não dá para reaproveitar
  return !!c && c.expires > Date.now() && Number(answer) === c.answer;
}

export const authRouter = Router();

authRouter.get('/captcha', (_req, res) => {
  for (const [k, v] of captchas) if (v.expires < Date.now()) captchas.delete(k); // limpeza
  const a = randomInt(1, 10), b = randomInt(1, 15), id = randomUUID();
  captchas.set(id, { answer: a + b, expires: Date.now() + 5 * 60_000 });
  res.json({ id, question: `${a} + ${b} = ?` });
});

authRouter.post('/login', rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Muitas tentativas de login. Aguarde 15 minutos e tente novamente.' } }), async (req, res) => {
  const { email, password, captchaId, captchaAnswer } = req.body ?? {};
  if (!checkCaptcha(captchaId, captchaAnswer)) return res.status(400).json({ error: 'Verificação de segurança incorreta' });
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
  // Mesma mensagem para e-mail ou senha errados: não revela se o usuário existe
  if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }
  const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, secret(), { expiresIn: '8h' });
  res.json({ token, user: { name: user.name, email: user.email, role: user.role } });
});
