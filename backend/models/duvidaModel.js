// ============================================================
// models/duvidaModel.js - Camada de Dados: Dúvidas
//
// Responsabilidade: Queries SQL da tabela `duvidas`.
// Aplica a lógica de anonimização: quando o tipo_visibilidade
// é 'anonima', o nome do autor é substituído na query.
// ============================================================

const db = require('../config/db');

const duvidaModel = {

    /**
     * Cria uma nova dúvida vinculada a um comunicado.
     * @param {object} dados - { comunicado_id, usuario_id, texto, tipo_visibilidade }
     * @returns {object} - { id: novoId }
     */
    criar({ comunicado_id, usuario_id, texto, tipo_visibilidade }) {
        const stmt = db.prepare(`
            INSERT INTO duvidas (comunicado_id, usuario_id, texto, tipo_visibilidade)
            VALUES (?, ?, ?, ?)
        `);
        const resultado = stmt.run(comunicado_id, usuario_id, texto, tipo_visibilidade);
        return { id: resultado.lastInsertRowid };
    },

    /**
     * Atualiza o texto de uma dúvida (apenas se ainda estiver pendente).
     * O controller valida se o usuário é o dono e o status é 'pendente'.
     * @param {number} id
     * @param {string} texto - Novo texto da dúvida
     * @returns {number} - Quantidade de linhas afetadas
     */
    atualizarTexto(id, texto) {
        const stmt = db.prepare(`
            UPDATE duvidas
            SET
                texto         = ?,
                atualizado_em = datetime('now', 'localtime')
            WHERE id = ? AND status = 'pendente'
        `);
        const resultado = stmt.run(texto, id);
        return resultado.changes;
    },

    /**
     * Registra a resposta do gestor a uma dúvida e muda o status.
     * @param {number} id            - ID da dúvida
     * @param {string} resposta      - Texto da resposta do gestor
     * @returns {number} - Quantidade de linhas afetadas
     */
    responder(id, resposta) {
        const stmt = db.prepare(`
            UPDATE duvidas
            SET
                resposta_gestor = ?,
                status          = 'respondida',
                atualizado_em   = datetime('now', 'localtime')
            WHERE id = ?
        `);
        const resultado = stmt.run(resposta, id);
        return resultado.changes;
    },

    /**
     * Exclui uma dúvida pelo ID.
     * @param {number} id
     * @returns {number} - Quantidade de linhas afetadas
     */
    deletar(id) {
        const stmt = db.prepare('DELETE FROM duvidas WHERE id = ?');
        const resultado = stmt.run(id);
        return resultado.changes;
    },

    /**
     * Busca uma dúvida pelo ID (sem anonimização - uso interno/gestor).
     * @param {number} id
     * @returns {object|undefined}
     */
    buscarPorId(id) {
        const stmt = db.prepare(`
            SELECT
                d.*,
                u.nome AS autor_nome,
                u.email AS autor_email
            FROM duvidas d
            JOIN usuarios u ON d.usuario_id = u.id
            WHERE d.id = ?
        `);
        return stmt.get(id);
    },

    /**
     * Lista as dúvidas públicas de um comunicado aplicando anonimização.
     * - Se tipo_visibilidade = 'publica'  → mostra o nome real do autor
     * - Se tipo_visibilidade = 'anonima'  → substitui o nome por texto fixo
     *
     * @param {number} comunicado_id
     * @returns {Array}
     */
    listarPublicasPorComunicado(comunicado_id) {
        const stmt = db.prepare(`
            SELECT
                d.id,
                d.comunicado_id,
                d.usuario_id,
                d.texto,
                d.tipo_visibilidade,
                d.status,
                d.resposta_gestor,
                d.criado_em,
                d.atualizado_em,
                -- Aplica anonimização diretamente na query SQL
                CASE
                    WHEN d.tipo_visibilidade = 'anonima' THEN 'Dúvida de um colaborador'
                    ELSE u.nome
                END AS autor_nome
            FROM duvidas d
            JOIN usuarios u ON d.usuario_id = u.id
            WHERE d.comunicado_id = ?
            ORDER BY d.criado_em ASC
        `);
        return stmt.all(comunicado_id);
    },

    /**
     * Lista TODAS as dúvidas de comunicados criados por um gestor.
     * Usado no painel de notificações do gestor (com nome real sempre visível).
     * @param {number} gestor_id
     * @returns {Array}
     */
    listarParaGestor(gestor_id) {
        const stmt = db.prepare(`
            SELECT
                d.id,
                d.comunicado_id,
                d.usuario_id,
                d.texto,
                d.tipo_visibilidade,
                d.status,
                d.resposta_gestor,
                d.criado_em,
                u.nome       AS autor_nome,
                c.titulo     AS comunicado_titulo
            FROM duvidas d
            JOIN usuarios    u ON d.usuario_id    = u.id
            JOIN comunicados c ON d.comunicado_id = c.id
            WHERE c.autor_id = ?
            ORDER BY
                -- Dúvidas pendentes primeiro
                CASE d.status WHEN 'pendente' THEN 0 ELSE 1 END,
                d.criado_em DESC
        `);
        return stmt.all(gestor_id);
    },
};

module.exports = duvidaModel;
