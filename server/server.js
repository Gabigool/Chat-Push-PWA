'use strict';

const express    = require('express');
const path       = require('path');
const crypto     = require('crypto');
const fs         = require('fs');
const helmet     = require('helmet');
const bodyParser = require('body-parser');

const app        = express();
const publicPath = path.resolve(__dirname, '../public');

// Render inyecta el puerto por variable de entorno; localmente usa 3000
const PORT = process.env.PORT || 3000;


// ─── PUNTO 3d: Hash SHA-256 del script inline ────────────────────────────────
const INLINE_SCRIPT = "window.APP_CONFIG={app:'ChatConPush',version:'1.0'};";
const scriptHash    = 'sha256-' + crypto
    .createHash('sha256')
    .update(INLINE_SCRIPT)
    .digest('base64');

console.log(`[CSP] Hash del script inline: '${scriptHash}'`);


// ─── Middleware base ──────────────────────────────────────────────────────────
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Genera un nonce criptográfico por petición
app.use((req, res, next) => {
    res.locals.nonce = crypto.randomBytes(16).toString('base64');
    next();
});


// ─── PUNTO 3: Content Security Policy ────────────────────────────────────────
app.use(helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            // (a) Base restrictiva — bloquea todo recurso no declarado
            defaultSrc: ["'none'"],

            // (b, d, g) Scripts: nonce dinámico + hash del inline + strict-dynamic
            scriptSrc: [
                (req, res) => `'nonce-${res.locals.nonce}'`,
                `'${scriptHash}'`,
                "'strict-dynamic'",
                "'self'",
                "https://cdnjs.cloudflare.com",
                "https://cdn.jsdelivr.net",
            ],

            // (b) Estilos CSS
            styleSrc: [
                "'self'",
                "https://fonts.googleapis.com",
                "https://use.fontawesome.com",
                "https://cdnjs.cloudflare.com",
            ],

            // (b) Fuentes tipográficas
            fontSrc: [
                "'self'",
                "https://fonts.gstatic.com",
                "https://use.fontawesome.com",
            ],

            // (b, e) Imágenes: self (ubicación) + https: (esquema)
            imgSrc: [
                "'self'",
                "https:",
                "data:",
            ],

            // (b) Conexiones fetch/XHR
            connectSrc: ["'self'"],

            // (c) Bloqueo de objetos
            objectSrc: ["'none'"],

            // (b) Sin marcos ni medios externos
            frameSrc:  ["'none'"],
            mediaSrc:  ["'none'"],

            // Workers: Service Worker local + PouchDB en sw.js
            workerSrc: ["'self'", "https://cdn.jsdelivr.net"],

            // (f) Control estricto
            baseUri:        ["'self'"],
            formAction:     ["'self'"],
            frameAncestors: ["'none'"],

            // PUNTO 4: convierte peticiones HTTP inseguras a HTTPS
            upgradeInsecureRequests: [],
        }
    },

    // ─── PUNTO 4: HSTS ───────────────────────────────────────────────────────
    // Render ya fuerza HTTPS a nivel de plataforma; el HSTS lo refuerza
    // diciéndole al navegador que recuerde usar HTTPS durante 1 año.
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    },

    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));


// ─── index.html con inyección de nonce ───────────────────────────────────────
app.get(['/', '/index.html'], (req, res) => {
    let html = fs.readFileSync(path.join(publicPath, 'index.html'), 'utf8');
    html = html.replace(/\{\{NONCE\}\}/g, res.locals.nonce);
    res.type('text/html').send(html);
});

// Archivos estáticos
app.use(express.static(publicPath));

// Rutas de la API
const routes = require('./routes');
app.use('/api', routes);


// ─── Servidor ─────────────────────────────────────────────────────────────────
// Un solo servidor HTTP — el HTTPS lo maneja Render a nivel de plataforma
// (PUNTO 1: certificado SSL/TLS real con Let's Encrypt, automático en Render)
app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});
