// ============================================================
// routes/authRoutes.js - Rotas de Autenticação
//
// Prefixo: /api/auth
// Rotas públicas (não requerem token JWT)
// ============================================================

const express        = require('express');
const router         = express.Router();
const authController = require('../controllers/authController');

// POST /api/auth/login
// Body: { email: string, senha: string }
// Retorna: { sucesso, token, usuario }
router.post('/login', authController.login);

module.exports = router;
