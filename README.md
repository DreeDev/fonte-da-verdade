# Fonte da Verdade

Plataforma corporativa de comunicados internos por setor, com confirmação de leitura ("Estou Ciente") e canal de dúvidas públicas ou anônimas entre colaboradores e gestores.

## Arquitetura

**Monolito Modular em Camadas (Cliente-Servidor + API REST)**

* **Cliente (Front-end):** HTML, CSS modular por template e JavaScript Vanilla desacoplado, com detecção automática e suporte a modo mobile dedicado.
* **Servidor (Back-end):** API RESTful em Node.js + Express organizada em camadas (Rotas, Middlewares de Autenticação/Autorização, Controllers e Models) conectada a um banco SQLite nativo (`node:sqlite`) com modo WAL ativado.

## Regras de Negócio

* **Confirmação de Leitura ("Estou Ciente"):** Cada colaborador registra ciência uma única vez por comunicado. Se houver uma dúvida pendente no comunicado, o botão de ciência fica bloqueado até que o gestor responda.
* **Dúvidas Públicas vs. Anônimas:** Colaboradores podem enviar perguntas públicas (exibindo seu nome) ou anônimas (o nome é ocultado diretamente na query SQL). Enquanto a dúvida estiver pendente, o autor pode editá-la ou excluí-la.
* **Isolamento por Setor:** Comunicados e dúvidas são filtrados pelo setor do usuário. Colaboradores só comentam em avisos do seu setor, e gestores só respondem dúvidas do próprio setor.

## Estrutura do Projeto

```text
Projeto- Fonte da Verdade/
├── index.html                    # Tela de login e seletor de Modo Mobile
├── iniciar.bat.example           # Modelo de script de inicialização (Windows)
├── .gitignore                    # Arquivos ignorados pelo Git (.env, node_modules, banco, docs)
├── assets/
│   ├── css/
│   │   ├── style.css             # Base compartilhada, variáveis e componentes globais
│   │   ├── login.css             # Estilos da tela de login
│   │   ├── colaborador.css       # Estilos do feed do colaborador (desktop)
│   │   └── gestor.css            # Estilos do painel do gestor (desktop)
│   └── js/
│       ├── api.js                # Camada de comunicação HTTP/JSON com a API REST
│       ├── auth.js               # Autenticação, JWT no localStorage e detecção mobile
│       ├── colaborador.js        # Lógica do feed, ciência e CRUD de dúvidas
│       └── gestor.js             # Lógica do painel, comunicados, respostas e equipe
├── templates/
│   ├── colaborador.html          # Feed do colaborador (desktop)
│   ├── gestor.html               # Painel do gestor (desktop)
│   ├── mobile-colaborador.html   # Feed slim para dispositivos móveis
│   └── mobile-gestor.html        # Painel slim para dispositivos móveis
└── backend/
    ├── server.js                 # Entry point Express, CORS, headers de segurança e rate limit
    ├── package.json              # Dependências do servidor
    ├── .env.example              # Modelo de variáveis de ambiente (PORT, JWT_SECRET, DB_PATH)
    ├── config/
    │   └── db.js                 # Conexão SQLite (WAL + busy_timeout) e auto-seed
    ├── database/
    │   ├── schema.sql            # Estrutura das tabelas
    │   └── seed.sql              # Dados iniciais de teste
    ├── middlewares/
    │   ├── autenticar.js         # Validação de token JWT
    │   └── autorizar.js          # Controle de acesso por perfil (RBAC)
    ├── routes/
    │   ├── authRoutes.js
    │   ├── comunicadoRoutes.js
    │   ├── duvidaRoutes.js
    │   └── gestorRoutes.js
    ├── controllers/
    │   ├── authController.js
    │   ├── comunicadoController.js
    │   ├── duvidaController.js
    │   └── gestorController.js
    └── models/
        ├── cienciaModel.js
        ├── comunicadoModel.js
        ├── duvidaModel.js
        └── usuarioModel.js
```

## Como Rodar na Máquina

### Pré-requisitos
* **Node.js** (v22 ou superior)

### Passo a passo
1. Copie `backend/.env.example` para `backend/.env` e defina sua `PORT` e `JWT_SECRET`.
2. Copie `iniciar.bat.example` para `iniciar.bat`, coloque a mesma porta do `.env` e dê dois cliques nele.

*(O próprio `iniciar.bat` instala as dependências, cria o banco SQLite, inicia o servidor e abre o navegador).*

## Credenciais de Teste (desenvolvimento)

As senhas de seed vêm de `SEED_*` no `.env` (veja `.env.example`). Sem essas variáveis, o padrão local é:

* **Gestor (TI):** `gestor@empresa.com` / `gestor123`
* **Colaborador (TI):** `colaborador@empresa.com` / `senha123`
* **Colaborador (Comercial):** `bruno@empresa.com` / `senha123`

Novos colaboradores cadastrados pelo gestor recebem uma senha temporária forte, exibida uma única vez, com troca obrigatória no primeiro acesso.

## Administrador Inicial (CLI)

O primeiro administrador é criado pela CLI, de forma idempotente:

```bash
npm --prefix backend run seed:admin
```

Os dados vêm de argumentos (`--nome`, `--email`, `--senha`, `--setor-id`/`--setor-nome`), de variáveis de ambiente (`ADMIN_*`, `SETOR_*`) ou de prompt interativo. Se o e-mail já existir, o comando encerra sem alterar a senha.

## Onboarding Fechado

Não há cadastro público nem rota `/setup`. Novos usuários só são criados por um administrador autenticado (perfil Gestor), pelo endpoint `POST /api/gestor/registrar-usuario`, que exige JWT válido (401 sem token, 403 para não-admin).

## Testes

```bash
npm --prefix backend test
```
