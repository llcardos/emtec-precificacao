# EMTEC · Motor de Regras de Precificação

Solução para o teste técnico de Desenvolvedor Full Stack da EMTEC.

Um sistema web onde um usuário autorizado cadastra **serviços, categorias de cliente, regiões, faixas de utilização e regras de cálculo** e executa o cálculo do preço com **memória de cálculo** completa. As regras são **dados no banco**, não código: criar, alterar, ativar ou desativar uma regra muda o resultado na hora, sem recompilar nem reiniciar nada.

> Exemplo do enunciado: Consultoria · Estratégico · Local · 60 unidades → 200,00 → 190,00 (R001 −5%) → **209,00** por unidade.
> Alterando a R001 de 5% para 7% na tela, o mesmo cálculo passa a dar **204,60**.

---

## Sumário

1. [Como rodar](#como-rodar)
2. [Usuários de teste](#usuários-de-teste)
3. [Arquitetura](#arquitetura)
4. [Modelo de dados](#modelo-de-dados)
5. [Como o cálculo funciona](#como-o-cálculo-funciona)
6. [API](#api)
7. [Testes](#testes)
8. [Decisões técnicas](#decisões-técnicas)
9. [Segurança](#segurança)
10. [Possíveis evoluções](#possíveis-evoluções)

---

## Como rodar

### Opção 1 · VM Ubuntu 24.04 limpa (deploy em 2 linhas)

```bash
sudo apt update && sudo apt install -y git
cd ~ && git clone https://github.com/llcardos/emtec-precificacao.git emtec && bash emtec/deploy.sh --seed
```

Acesse **http://localhost:8080** (ou `http://IP-DA-VM:8080` de outra máquina).

O `deploy.sh` faz, nesta ordem:

1. Instala o Docker (script oficial `get.docker.com`) **se ainda não estiver instalado**.
2. Cria o arquivo `.env` com um `JWT_SECRET` aleatório (`openssl rand -hex 32`), só na primeira vez.
3. Sobe os containers com `docker compose up -d --build`.
4. Com `--seed`, popula o banco com os dados iniciais do enunciado e os usuários de teste.

### Opção 2 · Máquina que já tem Docker

```bash
git clone https://github.com/llcardos/emtec-precificacao.git emtec
cd emtec
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up -d --build
docker compose exec api node dist/seed.js   # dados iniciais (rodar uma vez)
```

Comandos úteis:

```bash
docker compose ps                 # estado dos containers
docker compose logs -f api        # logs da API
docker compose down               # para tudo (os dados continuam no volume)
docker compose down -v            # para tudo e APAGA o banco
```

### Opção 3 · Modo desenvolvimento (hot reload)

Pré-requisitos: Node 22 e Docker.

```bash
# 1. Só o MongoDB em container
docker compose up -d mongo

# 2. API (porta 3333)
cd api
printf 'MONGO_URL=mongodb://localhost:27017/emtec\nJWT_SECRET=segredo-de-dev\n' > .env
npm install
npm run seed            # dados iniciais
npm run dev             # tsx watch: reinicia a cada alteração

# 3. Front (porta 5173), em outro terminal
cd web
npm install
npm run dev
```

Em dev, o Vite repassa `/api` para `localhost:3333` (veja `web/vite.config.ts`), então o front e a API parecem ter a mesma origem e não há problema de CORS.

---

## Usuários de teste

| Perfil | E-mail | Senha | Pode |
|---|---|---|---|
| Administrador | `admin@emtec.com` | `admin123` | Cadastrar e alterar regras e cadastros, ativar/desativar, calcular |
| Operador | `operador@emtec.com` | `operador123` | Consultar cadastros e regras, calcular |

O login tem um **captcha matemático** (ex.: `4 + 7 = ?`) validado no servidor.

> Senhas de demonstração. Em produção, cada usuário troca a sua na tela **Perfil** (mínimo 8 caracteres, com letra e número).

---

## Arquitetura

```
Navegador
   │  http://host:8080
   ▼
┌───────────────────────────┐
│ web  (nginx)              │  serve o build do React
│  /       → index.html     │
│  /api/*  → proxy ─────────┼──┐
└───────────────────────────┘  │
                               ▼
                 ┌───────────────────────────┐
                 │ api  (Node 22 + Express)  │  porta 3333 (interna)
                 │  auth JWT · validação Zod │
                 │  rotas → motor de cálculo │
                 └─────────────┬─────────────┘
                               ▼
                 ┌───────────────────────────┐
                 │ mongo  (MongoDB 7)        │  volume mongo_data
                 └───────────────────────────┘
```

Três containers num único `docker-compose.yml`:

| Serviço | Imagem | Papel |
|---|---|---|
| `web` | build próprio (Node para compilar → `nginx:1.27-alpine`) | Entrega o front e faz proxy de `/api` para a API. Única porta exposta: **8080**. |
| `api` | build próprio multi-stage (`node:22-alpine`) | API REST. Só acessível pela rede interna do Docker. Roda como usuário `node`, sem root. |
| `mongo` | `mongo:7` | Banco, com healthcheck. A API só sobe depois que o Mongo responde. |

### Stack

| Camada | Tecnologia |
|---|---|
| Front | React + TypeScript (Vite) |
| API | Node.js 22 + TypeScript (ESM), Express 5 |
| Banco | MongoDB 7 com Mongoose |
| Validação | Zod (mensagens em português) |
| Autenticação | JWT (`jsonwebtoken`) + `bcryptjs` |
| Segurança HTTP | `helmet`, `express-rate-limit`, `cors` |
| Testes | Vitest |
| Infra | Docker, Docker Compose, nginx |

### Estrutura de pastas

```
.
├── deploy.sh                 # deploy em VM limpa
├── docker-compose.yml        # mongo + api + web
├── api/
│   ├── Dockerfile
│   └── src/
│       ├── server.ts         # monta o Express, middlewares e rotas
│       ├── auth.ts           # login, captcha, JWT, permissão por perfil
│       ├── seed.ts           # dados iniciais do enunciado
│       ├── engine/
│       │   ├── calculate.ts          # ⭐ motor de cálculo (função pura)
│       │   ├── calculate.test.ts     # testes do motor
│       │   └── scenarios.test.ts     # cenários de negócio
│       ├── models/           # schemas Mongoose (catalog, rule, user, counter)
│       ├── routes/           # crud genérico, catálogo, regras, cálculo, perfil
│       ├── validation/       # schemas Zod
│       └── http/errors.ts    # tratamento central de erros
└── web/
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── api.ts            # cliente HTTP (token, erros, sessão expirada)
        ├── pages/            # Login, Calculator, Rules, Catalog, Profile
        ├── components/       # toast, menu do usuário, tema, etc.
        └── styles/           # CSS por tela
```

---

## Modelo de dados

Coleções no MongoDB:

| Coleção | Campos principais |
|---|---|
| `services` | `code` (auto), `name`, `basePrice`, `active` |
| `categories` | `code` (auto), `name`, `active` |
| `regions` | `code` (auto), `name`, `priceFactor`, `active` |
| `usagebands` | `minQty`, `maxQty` (`null` = "ou superior"), `surchargePct`, `active` |
| `rules` | ver abaixo |
| `users` | `name`, `email`, `passwordHash` (nunca retornado), `role` (`admin` / `operator`) |
| `counters` | sequência atômica para gerar o `code` dos cadastros |

### Uma regra

```json
{
  "code": "R001",
  "name": "Desconto Estratégico acima de 50",
  "priority": 10,
  "conditions": [
    { "field": "categoryCode", "operator": "eq", "value": 3 },
    { "field": "quantity",     "operator": "gt", "value": 50 }
  ],
  "action": { "type": "discount", "valueType": "percent", "value": 5, "applyOn": "subtotal" },
  "exclusiveGroup": null,
  "stopProcessing": false,
  "active": true
}
```

| Campo | Significado |
|---|---|
| `conditions` | Lista de condições. **Todas** precisam ser verdadeiras (E lógico). Lista vazia = vale sempre. |
| `field` | O que a condição olha: `serviceCode`, `categoryCode`, `regionCode`, `quantity`. |
| `operator` | `eq` (=), `neq` (≠), `gt` (>), `gte` (≥), `lt` (<), `lte` (≤), `between` (entre, inclusive), `in` (em uma lista). |
| `action.type` | `discount` (desconto) ou `surcharge` (acréscimo). |
| `action.valueType` | `percent` (%) ou `fixed` (R$). |
| `action.applyOn` | `subtotal` (em cascata, sobre o valor atual) ou `base` (sobre o valor inicial). |
| `priority` | Ordem de avaliação. **Menor número executa primeiro.** |
| `exclusiveGroup` | Regras do mesmo grupo não acumulam: só a primeira que casar é aplicada. |
| `stopProcessing` | Depois de aplicada, nenhuma outra regra é avaliada. |
| `active` | Liga/desliga a regra sem apagar. |
| `validFrom` / `validTo` | Vigência opcional. O motor já filtra por ela (ainda não exposta na tela). |

Campos e operadores são uma **lista fechada** (whitelist) validada no banco (Mongoose) e na entrada da API (Zod). O usuário monta regras combinando peças, mas nunca envia código ou expressões livres.

---

## Como o cálculo funciona

O motor fica em `api/src/engine/calculate.ts` e é uma **função pura**: recebe os dados prontos (contexto, preço base, fator da região, regras e faixas) e devolve o resultado. Não acessa banco nem rede. A rota `/api/calculate` busca os dados no Mongo e chama o motor.

### Passo a passo

1. **Valor inicial unitário** = valor base do serviço × fator da região.
2. A **faixa de utilização** correspondente à quantidade entra como uma **regra implícita**: prioridade `1000` (a última), grupo exclusivo `FAIXA`, acréscimo do percentual da faixa.
3. Junta as **regras ativas e vigentes** com a regra da faixa e ordena por prioridade.
4. Para cada regra, em ordem:
   - condições não atendidas → ignorada, motivo "Condições não atendidas";
   - grupo exclusivo já usado → ignorada, motivo "Grupo X já aplicado";
   - senão, aplica a ação (sobre o subtotal ou sobre o valor inicial), registra antes/depois;
   - se `stopProcessing`, para aqui.
5. O preço nunca fica negativo. Valores arredondados a 2 casas a cada passo.
6. **Total** = valor unitário final × quantidade.

### Por que a faixa é uma regra implícita

A Regra 3 do enunciado ("quantidade entre 51 e 100 → +10%") é igual à faixa 51–100 (+10%). Se as duas fossem aplicadas, o exemplo do enunciado daria 229,90 em vez de **209,00**. Colocando a R003 no grupo `FAIXA` com prioridade 30, ela é aplicada e a faixa (prioridade 1000, mesmo grupo) é ignorada com o motivo registrado. Se a R003 for desativada, a faixa assume e o resultado continua 209,00: o grupo funciona como "plano B".

### Exemplo do enunciado

Consultoria (200) · Estratégico · Local (×1,00) · 60 unidades:

| Passo | Regra | Resultado |
|---|---|---|
| Valor inicial | 200 × 1,00 | 200,00 |
| R001 (prior. 10) | Estratégico e qtd > 50 → −5% | 190,00 |
| R002 (prior. 20) | Nacional e Desenvolvimento | ignorada: condições não atendidas |
| R003 (prior. 30, FAIXA) | qtd entre 51 e 100 → +10% | 209,00 |
| Faixa 51–100 (prior. 1000, FAIXA) | +10% | ignorada: grupo FAIXA já aplicado |
| **Unitário final** | | **209,00** |
| **Total** | 209,00 × 60 | **12.540,00** |

### Conflitos entre regras

Resolvidos em três níveis, todos configuráveis na tela:

1. **Prioridade**: define a ordem.
2. **Grupo exclusivo**: impede que regras concorrentes se somem.
3. **Parar após aplicar**: uma regra "fecha a conta".

Detalhe: descontos e acréscimos percentuais em cascata são comutativos (200 × 0,95 × 1,10 = 200 × 1,10 × 0,95). A ordem só muda o resultado quando há valor fixo em R$, ação "sobre o valor inicial", grupo exclusivo ou "parar após aplicar". Os testes cobrem esses casos.

---

## API

Todas as rotas, exceto `/api/auth/*` e `/health`, exigem `Authorization: Bearer <token>`.
Leitura (GET) é liberada para qualquer usuário logado. Escrita exige perfil `admin`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Estado da API e do banco |
| GET | `/api/auth/captcha` | Gera um captcha (`id` + pergunta) |
| POST | `/api/auth/login` | `{ email, password, captchaId, captchaAnswer }` → `{ token, user }` |
| GET / PUT | `/api/me` | Dados do usuário logado / alterar nome |
| PUT | `/api/me/password` | Trocar a própria senha |
| GET / POST | `/api/{recurso}` | Listar / criar |
| GET / PUT | `/api/{recurso}/:id` | Detalhar / alterar |
| PATCH | `/api/{recurso}/:id/active` | Ativar ou desativar `{ active: true \| false }` |
| POST | `/api/calculate` | `{ serviceCode, categoryCode, regionCode, quantity }` → resultado + memória |

`{recurso}` = `services`, `categories`, `regions`, `usage-bands`, `rules`.

Erros seguem um formato único: `{ "error": "mensagem", "details": [{ "field", "message" }] }`. Erros inesperados devolvem um `requestId` que também aparece no log do servidor.

---

## Testes

```bash
cd api
npm install
npx vitest run
```

**24 testes** sobre o motor de cálculo (`calculate.test.ts` e `scenarios.test.ts`), incluindo:

- o exemplo do enunciado (209,00) e a alteração de 5% para 7% (204,60);
- limites: quantidade 50, 51, 100 e 101;
- fator de região, R002 e três regras em cascata;
- ordem com valor fixo, aplicação sobre o valor inicial, "parar após aplicar";
- grupo exclusivo como plano B (sem a R003, a faixa assume);
- regra nova criada só com dados;
- preço nunca negativo e condição malformada que não derruba o cálculo.

Como o motor é uma função pura, os testes não precisam de banco nem de servidor e rodam em milissegundos.

---

## Decisões técnicas

| Decisão | Motivo |
|---|---|
| **Regras como dados** (condições + ação + prioridade) | É o requisito central: mudar regra sem mudar código. Novas regras são só novos documentos. |
| **Whitelist de campos e operadores** em vez de expressões livres ou `eval` | Seguro (nada de código vindo do usuário), validável e fácil de explicar na tela. Novo operador = uma linha no objeto `OPS`. |
| **Motor como função pura**, separado das rotas | Testável sem banco, reaproveitável (ex.: simulação em lote, app mobile), fácil de raciocinar. |
| **Faixa de utilização como regra implícita** de menor precedência | Resolve a sobreposição entre a Regra 3 e a faixa 51–100 sem regra especial no código, e mantém tudo na mesma memória de cálculo. |
| **Memória de cálculo com regras ignoradas e o motivo** | O enunciado pede "regras avaliadas". Mostrar o motivo de cada regra não aplicada facilita auditoria e suporte. |
| **MongoDB** | Regras têm estrutura aninhada e variável (lista de condições, ação). Um documento por regra é natural. Também é o banco pedido na vaga. |
| **Código numérico automático** nos cadastros, imutável | As regras referenciam serviços/categorias/regiões por código. Mudar um código quebraria regras existentes. Gerado com contador atômico (`$inc`), sem colisão. |
| **Zod na entrada + Mongoose no banco** | Validação em duas camadas. Zod devolve mensagens amigáveis em português e descarta campos não esperados (evita *mass assignment*). |
| **CRUD genérico** (`routes/crud.ts`) | Os cinco cadastros têm o mesmo comportamento. Uma função gera as rotas, com ganchos para regras extras (ex.: faixas não podem se sobrepor). |
| **Ativar/desativar em vez de excluir** | Preserva histórico e evita quebrar referências. |
| **TypeScript em tudo** | Erros de tipo aparecem ao compilar, não em produção. O mesmo idioma no front e no back. |
| **Docker Compose com nginx na frente** | Uma porta só, front e API na mesma origem (sem CORS em produção), API e banco fora do alcance externo. Sobe igual em qualquer máquina com Docker. |
| **Build multi-stage** | Imagem final da API só com JavaScript compilado e dependências de produção: menor e com menos superfície de ataque. |

---

## Segurança

- Senhas com **bcrypt**; o hash nunca sai nas consultas (`select: false`).
- **JWT** com validade de 8 h; segredo gerado aleatoriamente no deploy. A API não sobe sem `JWT_SECRET` e `MONGO_URL`.
- **Perfis**: escrita só para `admin`, verificado no servidor (o front esconder botões é só conveniência).
- **Captcha** no login com resposta guardada só no servidor, uso único, expira em 5 min.
- **Rate limit**: 10 tentativas de login e 5 trocas de senha a cada 15 min.
- Mesma mensagem para e-mail ou senha errados (não revela se o usuário existe).
- **helmet** (cabeçalhos HTTP de segurança), limite de 100 KB no corpo das requisições.
- Erros internos não vazam detalhes: o cliente recebe só um código de rastreio.
- Container da API roda sem root; MongoDB e API não expostos fora da rede do Docker *(a porta 27017 está publicada no compose para facilitar o uso do Compass na demonstração; em produção, remover)*.

---

## Possíveis evoluções

- **Novos campos de condição** (ex.: dia da semana, tipo de contrato): incluir no contexto e na whitelist; o motor não muda.
- **Condições com OU** e grupos de condições aninhados.
- **Vigência na tela** (`validFrom`/`validTo` já existem no modelo e no motor).
- **Histórico de alterações** das regras (quem mudou, quando, valor anterior) e **simulação** antes de ativar.
- **Gravar cada cálculo** com a versão das regras usadas, para auditoria.
- **Cache** das regras ativas (memória ou Redis) com invalidação ao salvar, se o volume crescer.
- Captcha e rate limit em **Redis** para rodar várias instâncias da API.
- **HTTPS** no nginx, CI no GitHub Actions rodando os testes a cada push, testes de integração das rotas.
