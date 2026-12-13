# Changelog

## v1.0.0
* Estruturação completa em Monolito Modular em Camadas (Cliente-Servidor + API REST).
* Autenticação via JWT com senhas criptografadas em bcrypt e controle de acesso por perfil (Gestor e Colaborador).
* Feed de comunicados por setor com confirmação de leitura ("Estou Ciente") e bloqueio automático enquanto houver dúvida pendente.
* CRUD completo de dúvidas (criar, editar e excluir enquanto pendentes) com suporte a envio público ou anônimo.
* Templates dedicados para desktop e mobile com detecção automática de dispositivo móvel (sem precisar clicar) e opção de alternância manual na tela de login.
* Banco de dados SQLite nativo (`node:sqlite`) com modo WAL, `busy_timeout`, auto-schema e auto-seed.
* Hardening de rotas com cabeçalhos de segurança HTTP, rate limiting no login e proteção contra acesso entre setores (BOLA).
