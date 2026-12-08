import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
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

export const authRouter = Router();
authRouter.post('/login', rateLimit({ windowMs: 15 * 60_000, limit: 10 }), async (req, res) => {
  const { email, password } = req.body ?? {};
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
  // Mesma mensagem para e-mail ou senha errados: não revela se o usuário existe
  if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }
  const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, secret(), { expiresIn: '8h' });
  res.json({ token, user: { name: user.name, role: user.role } });
});
