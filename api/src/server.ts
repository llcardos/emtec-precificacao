import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { authRouter, authenticate, adminForWrites } from './auth.js';
import { servicesRouter, categoriesRouter, regionsRouter, usageBandsRouter } from './routes/catalog.js';
import { rulesRouter } from './routes/rules.js';
import { calculateRouter } from './routes/calculate.js';
import { meRouter } from './routes/me.js';
import { requestId, notFound, errorHandler } from './http/errors.js';

// Falha cedo: sem configuração obrigatória a API nem sobe (melhor que quebrar no 1º login)
for (const key of ['MONGO_URL', 'JWT_SECRET']) {
  if (!process.env[key]) { console.error(`Variável de ambiente ${key} não definida`); process.exit(1); }
}

const app = express();
app.use(requestId);
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded', db: up ? 'up' : 'down' });
});

app.use('/api/auth', authRouter);
app.use('/api', authenticate);
app.use('/api/services', adminForWrites, servicesRouter);
app.use('/api/categories', adminForWrites, categoriesRouter);
app.use('/api/regions', adminForWrites, regionsRouter);
app.use('/api/usage-bands', adminForWrites, usageBandsRouter);
app.use('/api/rules', adminForWrites, rulesRouter);
app.use('/api/calculate', calculateRouter);
app.use('/api/me', meRouter); // perfil do próprio usuário (sem adminForWrites)

app.use(notFound);
app.use(errorHandler);

process.on('unhandledRejection', (e) => console.error('Promise rejeitada sem tratamento:', e));
mongoose.connection.on('disconnected', () => console.warn('MongoDB desconectado'));
mongoose.connection.on('reconnected', () => console.info('MongoDB reconectado'));

const port = Number(process.env.PORT ?? 3333);
mongoose.connect(process.env.MONGO_URL!, { serverSelectionTimeoutMS: 5000 })
  .then(() => app.listen(port, () => console.log(`API em http://localhost:${port}`)))
  .catch((e) => { console.error('Não foi possível conectar ao MongoDB:', e.message); process.exit(1); });

export { app };
