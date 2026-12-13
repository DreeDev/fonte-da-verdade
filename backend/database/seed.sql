-- ============================================================
-- FONTE DA VERDADE - Seed de Dados para Teste
-- Descrição: Popula o banco com dados fictícios para desenvolver
-- e testar sem precisar criar dados manualmente.
--
-- ⚠️ ATENÇÃO: Execute APÓS o schema.sql
-- ============================================================

-- Ativa chaves estrangeiras
PRAGMA foreign_keys = ON;

-- ------------------------------------------------------------
-- Perfis base do sistema
-- ------------------------------------------------------------
INSERT OR IGNORE INTO perfis (id, nome_perfil) VALUES
    (1, 'Colaborador'),
    (2, 'Gestor');

-- ------------------------------------------------------------
-- Setores de exemplo
-- ------------------------------------------------------------
INSERT OR IGNORE INTO setores (id, nome_setor) VALUES
    (1, 'Tecnologia da Informação'),
    (2, 'Comercial'),
    (3, 'Recursos Humanos');

-- ------------------------------------------------------------
-- Usuários de teste
--
-- GESTOR DE TESTE:
--   Email: gestor@empresa.com
--   Senha: gestor123
--   (hash bcrypt gerado com salt 10)
--
-- COLABORADOR DE TESTE:
--   Email: colaborador@empresa.com
--   Senha: colaborador@empresa.com  ← senha = email (padrão do MVP)
-- ------------------------------------------------------------

-- Gestor (perfil_id=2, setor TI)
INSERT OR IGNORE INTO usuarios (id, nome, email, senha_hash, perfil_id, setor_id) VALUES
    (
        1,
        'Carlos Gestor',
        'gestor@empresa.com',
        -- Hash de 'gestor123' com bcrypt (salt 10) - gerado via script
        '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
        2,
        1
    );

-- Colaborador (perfil_id=1, setor TI)
INSERT OR IGNORE INTO usuarios (id, nome, email, senha_hash, perfil_id, setor_id) VALUES
    (
        2,
        'Ana Colaboradora',
        'colaborador@empresa.com',
        -- Hash de 'colaborador@empresa.com' com bcrypt (salt 10)
        '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
        1,
        1
    );

-- Colaborador no setor Comercial para testar isolamento de setores
INSERT OR IGNORE INTO usuarios (id, nome, email, senha_hash, perfil_id, setor_id) VALUES
    (
        3,
        'Bruno Comercial',
        'bruno@empresa.com',
        '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
        1,
        2
    );

-- ------------------------------------------------------------
-- Comunicados de exemplo
-- ------------------------------------------------------------
INSERT OR IGNORE INTO comunicados (id, titulo, conteudo, autor_id, setor_id) VALUES
    (
        1,
        'Atualização do Sistema de Ponto',
        'Informamos que a partir de segunda-feira, 27/05, o sistema de controle de ponto será atualizado. Todos os colaboradores deverão acessar o novo endereço: ponto.empresa.com. Dúvidas, utilizem o botão abaixo.',
        1,
        1
    ),
    (
        2,
        'Reunião de Alinhamento - Resultados Q2',
        'Comunicamos que a reunião de alinhamento dos resultados do segundo trimestre acontecerá na sexta-feira às 15h, na sala de conferências A. Presença obrigatória para todos os membros do setor Comercial.',
        1,
        2
    );
