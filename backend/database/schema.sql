-- ============================================================
-- FONTE DA VERDADE - Schema do Banco de Dados (SQLite)
-- Versão: 1.0 (MVP)
-- Descrição: Script de criação de todas as tabelas do sistema
-- ============================================================

-- Ativa o suporte a chaves estrangeiras no SQLite
PRAGMA foreign_keys = ON;

-- ------------------------------------------------------------
-- TABELA: perfis
-- Armazena os tipos de perfis disponíveis no sistema.
-- Valores fixos: 1 = Colaborador, 2 = Gestor
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS perfis (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome_perfil TEXT    NOT NULL UNIQUE
);

-- ------------------------------------------------------------
-- TABELA: setores
-- Representa os departamentos/setores da empresa.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS setores (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome_setor  TEXT    NOT NULL UNIQUE
);

-- ------------------------------------------------------------
-- TABELA: usuarios
-- Armazena todos os usuários do sistema (gestores e colaboradores).
-- - perfil_id: FK para a tabela perfis (1=Colaborador, 2=Gestor)
-- - setor_id:  FK para a tabela setores
-- - senha_hash: senha criptografada com bcrypt (NUNCA texto puro)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    senha_hash  TEXT    NOT NULL,
    perfil_id   INTEGER NOT NULL,
    setor_id    INTEGER NOT NULL,
    criado_em   DATETIME DEFAULT (datetime('now', 'localtime')),

    FOREIGN KEY (perfil_id) REFERENCES perfis(id),
    FOREIGN KEY (setor_id)  REFERENCES setores(id)
);

-- ------------------------------------------------------------
-- TABELA: comunicados
-- Armazena os comunicados criados pelos gestores.
-- - autor_id:  FK para o usuário gestor que criou o comunicado
-- - setor_id:  FK para o setor de destino do comunicado
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comunicados (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo      TEXT    NOT NULL,
    conteudo    TEXT    NOT NULL,
    autor_id    INTEGER NOT NULL,
    setor_id    INTEGER NOT NULL,
    criado_em   DATETIME DEFAULT (datetime('now', 'localtime')),
    atualizado_em DATETIME DEFAULT (datetime('now', 'localtime')),

    FOREIGN KEY (autor_id)  REFERENCES usuarios(id),
    FOREIGN KEY (setor_id)  REFERENCES setores(id)
);

-- ------------------------------------------------------------
-- TABELA: duvidas
-- Armazena as dúvidas enviadas pelos colaboradores em um comunicado.
-- - tipo_visibilidade: 'publica' (com nome) ou 'anonima' (sem nome)
-- - status: 'pendente' (sem resposta) ou 'respondida'
-- - resposta_gestor: campo preenchido quando o gestor responde
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS duvidas (
    id                INTEGER  PRIMARY KEY AUTOINCREMENT,
    comunicado_id     INTEGER  NOT NULL,
    usuario_id        INTEGER  NOT NULL,
    texto             TEXT     NOT NULL,
    tipo_visibilidade TEXT     NOT NULL DEFAULT 'publica'
                               CHECK(tipo_visibilidade IN ('publica', 'anonima')),
    status            TEXT     NOT NULL DEFAULT 'pendente'
                               CHECK(status IN ('pendente', 'respondida')),
    resposta_gestor   TEXT,
    criado_em         DATETIME DEFAULT (datetime('now', 'localtime')),
    atualizado_em     DATETIME DEFAULT (datetime('now', 'localtime')),

    FOREIGN KEY (comunicado_id) REFERENCES comunicados(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id)    REFERENCES usuarios(id)
);

-- ------------------------------------------------------------
-- TABELA: ciencias
-- Tabela pivot que registra quando um colaborador clica em
-- "Estou Ciente" para um comunicado. Evita duplicatas via
-- chave única composta (usuario_id + comunicado_id).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ciencias (
    id            INTEGER  PRIMARY KEY AUTOINCREMENT,
    usuario_id    INTEGER  NOT NULL,
    comunicado_id INTEGER  NOT NULL,
    registrado_em DATETIME DEFAULT (datetime('now', 'localtime')),

    UNIQUE (usuario_id, comunicado_id),
    FOREIGN KEY (usuario_id)    REFERENCES usuarios(id),
    FOREIGN KEY (comunicado_id) REFERENCES comunicados(id) ON DELETE CASCADE
);
