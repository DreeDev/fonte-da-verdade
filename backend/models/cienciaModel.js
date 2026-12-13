// ============================================================
// models/cienciaModel.js - Camada de Dados: Ciências ("Estou Ciente")
//
// Responsabilidade: Queries da tabela pivot `ciencias`.
// Registra quando um colaborador confirma que leu um comunicado.
// ============================================================

const db = require('../config/db');

const cienciaModel = {

    /**
     * Registra que um colaborador está ciente de um comunicado.
     * A tabela tem uma UNIQUE constraint em (usuario_id, comunicado_id),
     * então INSERT OR IGNORE evita duplicatas silenciosamente.
     *
     * @param {number} usuario_id    - ID do colaborador
     * @param {number} comunicado_id - ID do comunicado
     * @returns {boolean} - true se registrou novo, false se já existia
     */
    registrar(usuario_id, comunicado_id) {
        const stmt = db.prepare(`
            INSERT OR IGNORE INTO ciencias (usuario_id, comunicado_id)
            VALUES (?, ?)
        `);
        const resultado = stmt.run(usuario_id, comunicado_id);
        // lastInsertRowid é 0 se a linha já existia (por causa do OR IGNORE)
        return resultado.changes === 1;
    },

    /**
     * Verifica se um colaborador já marcou ciência em um comunicado.
     * @param {number} usuario_id
     * @param {number} comunicado_id
     * @returns {boolean}
     */
    jaRegistrou(usuario_id, comunicado_id) {
        const stmt = db.prepare(`
            SELECT id FROM ciencias
            WHERE usuario_id = ? AND comunicado_id = ?
        `);
        return !!stmt.get(usuario_id, comunicado_id);
    },

    /**
     * Conta quantos colaboradores marcaram ciência em um comunicado.
     * @param {number} comunicado_id
     * @returns {number}
     */
    contarPorComunicado(comunicado_id) {
        const stmt = db.prepare(`
            SELECT COUNT(*) as total FROM ciencias WHERE comunicado_id = ?
        `);
        return stmt.get(comunicado_id).total;
    },
};

module.exports = cienciaModel;
