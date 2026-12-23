// authRoutes: login (público) e troca de senha (/api/auth).

const express        = require('express');
const router         = express.Router();
const authController = require('../controllers/authController');
const autenticar     = require('../middlewares/autenticar');

// POST /api/auth/login
// Body: { email: string, senha: string }
// Retorna: { sucesso, token, usuario, deve_trocar_senha }
router.post('/login', authController.login);

// PUT /api/auth/senha
// Body: { senha_atual: string, nova_senha: string }
// Requer token JWT. Troca a senha e limpa a exigência de troca.
router.put('/senha', autenticar, authController.trocarSenha);

module.exports = router;
