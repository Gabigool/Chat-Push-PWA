// Routes.js - Módulo de rutas
const express = require('express');
const router  = express.Router();
const push    = require('./push');
const { body, validationResult } = require('express-validator');

// Valores permitidos para el campo "user"
const USUARIOS_VALIDOS = ['spiderman', 'ironman', 'wolverine', 'thor', 'hulk'];

const mensajes = [
  {
    _id: 'XXX',
    user: 'spiderman',
    mensaje: 'Hola Mundo'
  }
];


// Get mensajes
router.get('/', function (req, res) {
  res.json(mensajes);
});


// ─── PUNTO 2: Reglas de validación y saneamiento ──────────────────────────────
// Se valida cada campo antes de procesarlo:
//   - mensaje: no puede estar vacío, se eliminan espacios extremos y
//              se limita a 500 caracteres para evitar abusos.
//   - user: debe pertenecer exactamente a la lista de personajes válidos,
//           lo que previene inyección de valores arbitrarios.
const validarMensaje = [
  body('mensaje')
    .notEmpty().withMessage('El mensaje no puede estar vacío')
    .trim()
    .isLength({ max: 500 }).withMessage('El mensaje no puede superar 500 caracteres'),
  body('user')
    .notEmpty().withMessage('El usuario es obligatorio')
    .trim()
    .isIn(USUARIOS_VALIDOS).withMessage(`Usuario no válido. Debe ser uno de: ${USUARIOS_VALIDOS.join(', ')}`),
];


// Post mensaje
router.post('/', validarMensaje, function (req, res) {

  // Si la validación encontró errores, se rechaza la petición con 400
  const errores = validationResult(req);
  if (!errores.isEmpty()) {
    return res.status(400).json({ ok: false, errores: errores.array() });
  }

  const mensaje = {
    mensaje: req.body.mensaje,
    user:    req.body.user
  };

  mensajes.push(mensaje);

  console.log(mensajes);

  // Enviar notificación push a todos los suscritos
  const notificacion = {
    titulo:  `Nuevo mensaje de ${mensaje.user}`,
    cuerpo:  mensaje.mensaje,
    usuario: mensaje.user
  };

  push.sendPush(notificacion);

  res.json({
    ok: true,
    mensaje
  });
});


// Almacenar la suscripción
router.post('/subscribe', (req, res) => {

  const suscripcion = req.body;

  push.addSubscription(suscripcion);

  res.json('subscribe');
});


// Devolver la clave pública VAPID
router.get('/key', (req, res) => {

  const key = push.getKey();

  res.send(key);
});


// Enviar una notificación PUSH manualmente desde el servidor
router.post('/push', (req, res) => {

  const post = {
    titulo:  req.body.titulo,
    cuerpo:  req.body.cuerpo,
    usuario: req.body.usuario
  };

  push.sendPush(post);

  res.json(post);
});


module.exports = router;
