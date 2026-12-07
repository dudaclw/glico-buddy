# 🌱 Glico Buddy (DailyGlico)

Diário de glicemia **mobile-first** com cara de jogo *cozy*. Você registra suas medições e, em troca, cuida de uma fazendinha: cada registro faz as plantas crescerem, rende moedas (**ATP**) e desbloqueia sementes, decorações e novos canteiros.

A ideia é transformar o hábito, que muita gente acha cansativo, em algo leve e gratificante. O app premia **a constância do registro, nunca o valor da glicemia**.

> ⚠️ **Aviso:** o Glico Buddy é um diário pessoal e um projeto de estudo. Ele **não é um dispositivo médico**, não dá orientação clínica e não calcula doses de insulina. Decisões sobre tratamento são com a sua equipe de saúde.

**🔗 [glico-buddy.vercel.app](https://glico-buddy.vercel.app)** · Repositório: <https://github.com/dudaclw/glico-buddy>

---

## ✨ Funcionalidades

### 📓 Diário glicêmico
- **Registro rápido** (`/app/new`): valor em mg/dL, período do dia, data/hora, unidades de insulina e observações.
- **9 períodos do dia**: jejum, café da manhã, antes/depois do almoço, café da tarde, antes/depois do jantar, antes de dormir e madrugada.
- **Histórico** (`/app/history`): registros agrupados por dia, filtro por mês, edição e exclusão.
- **Importação de medições antigas** a partir de um arquivo `.json`, com detecção de duplicados e de registros inválidos.
- **Painel inicial** (`/app`): última glicemia com selo de status (dentro ou fora do alvo), média geral, medições de hoje e "próximas missões" (os períodos que ainda faltam hoje).

### 📊 Relatórios
- **Gráfico de evolução** com filtro de 7 dias, 30 dias, 90 dias ou tudo. Com muitos pontos, o gráfico passa a mostrar uma média por dia para continuar legível no celular.
- **Resumo por período do dia**: quantidade e média de cada período.
- **Exportação em JSON** por intervalo de datas, com resumo (total, média, mínima e máxima) e a lista de medições.

### 🎮 Gamificação
- **ATP**: moeda do jogo, ganha ao registrar.
- **Fazenda** (`/app/farm`): canteiros onde você planta sementes que crescem a cada registro.
- **Lojinha**: sementes (alface, cenoura, tomate, morango, milho, girassol, abóbora, tulipa e melancia) e decorações (cerca, flores, cesta, fonte e galinha).
- **Coleção**: guarda tudo o que você já colheu.
- **Sequência (streak)**: dias seguidos registrando, com marcos de recompensa.
- **Mascote** pixel art e visual em tons de madeira, grama e céu.

### 🎨 Outros
- Tema claro e escuro.
- Instalável como PWA (`manifest.webmanifest`, ícones 192 e 512, abre em `/app`).
- Interface em português do Brasil.

---

## 🧮 Como o jogo funciona

### Ganhando ATP

| Ação | ATP |
| --- | --- |
| Registro de glicemia, **qualquer que seja o valor** | +10 |
| Registro com insulina informada | +5 |
| 3º período registrado no dia | +15 (bônus) |
| Colher uma planta | `10 + registros necessários × 2` |
| Marcos de sequência: 3 / 7 / 14 / 30 dias | +25 / +60 / +150 / +400 |

Regras anti-abuso, para o jogo premiar o hábito e não incentivar esconder valores:

- Cada **período do dia rende ATP uma única vez**, com limite de **4 registros premiados por dia**. Apagar e registrar de novo não paga outra vez.
- O ATP vem **só do hábito de registrar**: uma leitura alta ou baixa rende o mesmo que uma na meta, e a ficha de saúde não rende ATP. Não existe vantagem em omitir ou trocar uma medição.
- Medições **importadas** por JSON não geram ATP nem fazem a fazenda crescer.
- A colheita depende do tamanho da semente, não do valor da glicemia.
- Os marcos de sequência só valem enquanto a sequência atual os sustenta. Se ela quebrar, dá para conquistá-los de novo no ciclo seguinte.

### Plantando e colhendo

1. Compre uma semente na lojinha com ATP.
2. Plante em um canteiro vazio. A fazenda abre no 1º dia com **3 canteiros**. O 4º e o 5º se abrem sozinhos com **3 e 7 dias com registro**, e o 6º (150 ATP) e o 7º (300 ATP) são comprados.
3. Cada registro que conta faz **todas as plantas crescerem 1 passo**: semente, brotinho, crescendo e completa.
4. Quando a planta completa, colha para receber ATP, liberar o canteiro e adicionar a espécie à coleção.

| Semente | Preço (ATP) | Registros para crescer |
| --- | --- | --- |
| 🥬 Alface | 20 | 2 |
| 🥕 Cenoura | 30 | 3 |
| 🍅 Tomate | 45 | 4 |
| 🍓 Morango | 60 | 5 |
| 🌽 Milho | 75 | 6 |
| 🌻 Girassol | 90 | 7 |
| 🎃 Abóbora | 110 | 8 |
| 🌷 Tulipa | 125 | 9 |
| 🍉 Melancia | 150 | 10 |

Decorações são compradas uma única vez: 🪵 cerca (80), 🌼 canteiro de flores (120), 🧺 cesta (160), ⛲ fonte (220) e 🐓 galinha (300).

---

## 🧱 Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | [TanStack Start](https://tanstack.com/start) (React 19, SSR) + [TanStack Router](https://tanstack.com/router) (rotas por arquivo) |
| Build | [Vite 7](https://vite.dev) + [Nitro](https://nitro.build) (preset `vercel`) |
| Linguagem | TypeScript |
| Estilo | [Tailwind CSS 4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) (Radix UI) + `lucide-react` |
| Dados do servidor | [TanStack Query](https://tanstack.com/query) |
| Gráficos | [Recharts](https://recharts.org) |
| Formulários e validação | React Hook Form + Zod |
| Backend (preparado) | [Supabase](https://supabase.com) (auth e Postgres com RLS) |
| Qualidade | ESLint + Prettier |

---

## 🗂️ Estrutura do projeto

```text
src/
├── routes/                 # Rotas por arquivo (TanStack Router)
│   ├── __root.tsx          #   shell HTML, tema, QueryClient, toasts, 404 e erro
│   ├── index.tsx / login.tsx   # redirecionam para /app
│   ├── app.tsx             #   layout do app: fundo, botão da fazenda e BottomNav
│   ├── app.index.tsx       #   painel inicial
│   ├── app.new.tsx         #   nova medição
│   ├── app.history.tsx     #   histórico, edição e importação
│   ├── app.reports.tsx     #   gráficos e exportação
│   ├── app.farm.tsx        #   fazenda, lojinha, coleção e inventário
│   └── app.profile.tsx     #   perfil, tema e metas
├── services/               # Regra de negócio e persistência (localStorage)
│   ├── measurements.ts     #   CRUD, normalização e importação
│   ├── rewards.ts          #   ATP e regras anti-abuso
│   ├── streak.ts           #   sequência e marcos
│   ├── farm.ts             #   plantio, crescimento, colheita e expansão
│   ├── farmShop.ts         #   catálogo, compras e inventário
│   ├── farmCollection.ts   #   coleção de colheitas
│   ├── profile.ts          #   nome da fazenda
│   └── theme.ts            #   tema claro/escuro
├── hooks/                  # Hooks que ligam os services ao React
├── components/             # BottomNav, Mascot, cozy.tsx, farm.tsx e ui/ (shadcn)
├── types/                  # Tipos de Measurement e Farm
├── utils/                  # Cálculos (médias, agrupamentos, dados do gráfico)
├── integrations/supabase/  # Cliente, tipos e middlewares do Supabase
└── lib/                    # Auth, utilitários, config de servidor e páginas de erro
supabase/
└── migrations/             # Schema de profiles e measurements com RLS
public/                     # Ícones PWA, manifest e imagem de fundo da fazenda
```

### Como os dados fluem

Cada *service* lê e grava no `localStorage` e dispara um evento (`glicotrack_*_changed`). Os *hooks* assinam esses eventos, então todas as telas se atualizam sozinhas quando algo muda. Os dados são normalizados e validados na leitura, e valores corrompidos são descartados em vez de quebrar o app.

Chaves usadas no navegador: `glicotrack_measurements`, `glicotrack_user_rewards`, `glicotrack_rewarded_slots`, `glicotrack_streak_claims`, `glicotrack_farm`, `glicotrack_farm_inventory`, `glicotrack_farm_collection`, `glicotrack_profile` e `theme`.

---

## 💾 Persistência: estado atual

Hoje o app roda como **protótipo local**: **não há login** (`/` e `/login` redirecionam para `/app`) e **todos os dados ficam no `localStorage` do navegador**. Isso tem consequências:

- Limpar os dados do site ou trocar de aparelho **apaga** o diário e a fazenda. Use a **exportação em JSON** como backup.
- Não há sincronização entre dispositivos.

A integração com o Supabase já está escrita (cliente, provider de autenticação em `src/lib/auth.tsx`, middlewares e tipos), mas ainda **não está ligada às telas**. As migrations em `supabase/migrations/` criam:

- `profiles`: nome, data de nascimento, tipo de diabetes e meta mínima/máxima (padrão 70–180), criado automaticamente no cadastro por um trigger.
- `measurements`: valor, período, insulina, observações e data, com índice por usuário e data.

As duas tabelas têm **Row Level Security**, então cada usuária(o) só enxerga e altera os próprios dados.

---

## 🚀 Como rodar

Pré-requisitos: [Node.js](https://nodejs.org) e npm.

```bash
git clone https://github.com/dudaclw/glico-buddy.git
cd glico-buddy
npm install
npm run dev
```

O app abre em <http://localhost:5173/app>. Não precisa de variáveis de ambiente para usar o modo local.

### Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (Nitro, preset Vercel) |
| `npm run build:dev` | Build em modo desenvolvimento |
| `npm run preview` / `npm start` | Servidor de preview do build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier em todo o projeto |

### Variáveis de ambiente (opcional, só para o Supabase)

Crie um `.env` na raiz (ele já está no `.gitignore`):

```env
VITE_SUPABASE_URL=https://<seu-projeto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<sua-chave-publica>
```

Para criar as tabelas, aplique as migrations de `supabase/migrations/` no seu projeto (por exemplo com a [Supabase CLI](https://supabase.com/docs/guides/local-development)).

---

## ☁️ Deploy

O `vite.config.ts` usa o Nitro com o preset **Vercel**, então o projeto está pronto para o deploy na Vercel: importe o repositório e use o build padrão (`npm run build`).

---

## 🛣️ Próximos passos

- Ligar autenticação e persistência ao Supabase, trocando o `localStorage` pelas tabelas existentes.
- Sincronizar a fazenda e as recompensas entre dispositivos.
- Fazer as metas mínima/máxima do perfil valerem em todo o app (hoje o alvo de 70–180 mg/dL é fixo no código).

---

## 📄 Licença

Ainda não há um arquivo de licença no repositório.
