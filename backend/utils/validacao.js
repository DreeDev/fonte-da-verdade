// validacao: regras de e-mail, senha forte e geração de senha temporária.

const crypto = require('crypto');

// Placeholders conhecidos que nunca devem ser usados como credencial real.
const PLACEHOLDERS = new Set([
    '',
    'CHANGEME',
    'SUA_SENHA_AQUI',
    'DEFINA_UMA_SENHA_FORTE_AQUI',
]);

/** Valida o formato básico de um e-mail. */
function validarEmail(email = '') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
}

/**
 * Aplica a política de senha forte.
 * @returns {{ valida: boolean, mensagem: string }}
 */
function validarSenhaForte(senha = '') {
    const requisitos = [];
    if (senha.length < 8) requisitos.push('mínimo de 8 caracteres');
    if (!/[A-Z]/.test(senha)) requisitos.push('uma letra maiúscula');
    if (!/[a-z]/.test(senha)) requisitos.push('uma letra minúscula');
    if (!/[0-9]/.test(senha)) requisitos.push('um número');
    if (!/[^A-Za-z0-9]/.test(senha)) requisitos.push('um caractere especial');

    return {
        valida: requisitos.length === 0,
        mensagem: requisitos.length ? `A senha deve conter ${requisitos.join(', ')}.` : '',
    };
}

/**
 * Gera uma senha temporária que já satisfaz a política.
 * Garante ao menos uma maiúscula, uma minúscula, um número e um especial.
 */
function gerarSenhaTemporaria() {
    const maiusculas = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const minusculas = 'abcdefghijkmnpqrstuvwxyz';
    const numeros    = '23456789';
    const especiais  = '!@#$%&*';
    const todos      = maiusculas + minusculas + numeros + especiais;

    const escolher = (chars) => chars[crypto.randomInt(chars.length)];
    const chars = [
        escolher(maiusculas),
        escolher(minusculas),
        escolher(numeros),
        escolher(especiais),
    ];
    while (chars.length < 12) chars.push(escolher(todos));

    // Embaralha para que as classes garantidas não fiquem em posições previsíveis
    for (let i = chars.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

/** Indica se um valor de ambiente ainda é placeholder e deve ser ignorado. */
function ehPlaceholder(valor = '') {
    return PLACEHOLDERS.has(String(valor).trim().toUpperCase());
}

module.exports = { validarEmail, validarSenhaForte, gerarSenhaTemporaria, ehPlaceholder };
