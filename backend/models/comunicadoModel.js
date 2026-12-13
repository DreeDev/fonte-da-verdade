// ============================================================
// models/comunicadoModel.js - Camada de Dados: Comunicados
//
// Responsabilidade: Todas as queries SQL da tabela `comunicados`.
// Inclui filtros inteligentes para ocultar comunicados que o
// colaborador já marcou como "Estou Ciente".
// ============================================================

const db = require('../config/db');

const comunicadoModel = {

    /**
     * Cria um novo comunicado no banco.
     * @param {object} dados - { titulo, conteudo, autor_id, setor_id }
     * @returns {object} - { id: novoId }
     */
    criar({ titulo, conteudo, autor_id, setor_id }) {
        const stmt = db.prepare(`
            INSERT INTO comunicados (titulo, conteudo, autor_id, setor_id)
            VALUES (?, ?, ?, ?)
        `);
        const resultado = stmt.run(titulo, conteudo, autor_id, setor_id);
        return { id: resultado.lastInsertRowid };
    },

    /**
     * Atualiza o título e/ou conteúdo de um comunicado existente.
     * A verificação de autoria (se é o dono) é feita no controller.
     * @param {number} id - ID do comunicado
     * @param {object} dados - { titulo, conteudo, setor_id }
     * @returns {number} - Quantidade de linhas afetadas
     */
    atualizar(id, { titulo, conteudo, setor_id }) {
        const stmt = db.prepare(`
            UPDATE comunicados
            SET
                titulo        = ?,
                conteudo      = ?,
                setor_id      = ?,
                atualizado_em = datetime('now', 'localtime')
            WHERE id = ?
        `);
        const resultado = stmt.run(titulo, conteudo, setor_id, id);
        return resultado.changes; // 0 se não encontrou, 1 se atualizou
    },

    /**
     * Busca um comunicado pelo ID com dados completos (autor e setor).
     * @param {number} id
     * @returns {object|undefined}
     */
    buscarPorId(id) {
        const stmt = db.prepare(`
            SELECT
                c.id,
                c.titulo,
                c.conteudo,
                c.autor_id,
                c.setor_id,
                c.criado_em,
                c.atualizado_em,
                u.nome       AS autor_nome,
                s.nome_setor AS setor_nome
            FROM comunicados c
            JOIN usuarios u ON c.autor_id = u.id
            JOIN setores  s ON c.setor_id = s.id
            WHERE c.id = ?
        `);
        return stmt.get(id);
    },

    /**
     * Lista os comunicados de um setor específico para um colaborador,
     * EXCLUINDO os que ele já marcou como "Estou Ciente".
     * Também carrega as dúvidas públicas/anônimas de cada comunicado.
     *
     * @param {number} setor_id   - Setor do colaborador
     * @param {number} usuario_id - ID do colaborador logado
     * @returns {Array} - Comunicados com suas dúvidas públicas
     */
    listarPorSetorParaColaborador(setor_id, usuario_id) {
        const stmt = db.prepare(`
            SELECT
                c.id,
                c.titulo,
                c.conteudo,
                c.criado_em,
                c.atualizado_em,
                u.nome AS autor_nome
            FROM comunicados c
            JOIN usuarios u ON c.autor_id = u.id
            -- Exclui comunicados que o colaborador já marcou como ciente
            WHERE c.setor_id = ?
              AND c.id NOT IN (
                  SELECT comunicado_id FROM ciencias WHERE usuario_id = ?
              )
            ORDER BY c.criado_em DESC
        `);
        return stmt.all(setor_id, usuario_id);
    },

    /**
     * Lista TODOS os comunicados de um setor (visão do Gestor).
     * Inclui contagem de ciências e dúvidas pendentes.
     * @param {number} setor_id
     * @returns {Array}
     */
    listarPorSetorParaGestor(setor_id) {
        const stmt = db.prepare(`
            SELECT
                c.id,
                c.titulo,
                c.conteudo,
                c.criado_em,
                c.atualizado_em,
                u.nome AS autor_nome,
                s.nome_setor,
                (SELECT COUNT(*) FROM ciencias  ci WHERE ci.comunicado_id = c.id)                       AS total_ciencias,
                (SELECT COUNT(*) FROM duvidas   dv WHERE dv.comunicado_id = c.id AND dv.status = 'pendente') AS duvidas_pendentes
            FROM comunicados c
            JOIN usuarios u ON c.autor_id = u.id
            JOIN setores  s ON c.setor_id = s.id
            WHERE c.setor_id = ?
            ORDER BY c.criado_em DESC
        `);
        return stmt.all(setor_id);
    },
};

module.exports = comunicadoModel;
