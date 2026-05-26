var url = window.location.href;
var swLocation = '/sw.js';

var swReg;
window.enviarNotificacion = enviarNotificacion;

if (navigator.serviceWorker) {

    if (url.includes('localhost')) {
        swLocation = '/sw.js';
    }

    window.addEventListener('load', function () {

        navigator.serviceWorker.register(swLocation).then(function (reg) {

            swReg = reg;
            swReg.pushManager.getSubscription().then(verificaSuscripcion);

        });

    });

}


// Referencias de jQuery
var titulo       = $('#titulo');
var nuevoBtn     = $('#nuevo-btn');
var salirBtn     = $('#salir-btn');
var cancelarBtn  = $('#cancel-btn');
var postBtn      = $('#post-btn');
var avatarSel    = $('#seleccion');
var timeline     = $('#timeline');

var modal        = $('#modal');
var modalAvatar  = $('#modal-avatar');
var avatarBtns   = $('.seleccion-avatar');
var txtMensaje   = $('#txtMensaje');

var btnActivadas    = $('.btn-noti-activadas');
var btnDesactivadas = $('.btn-noti-desactivadas');

var usuario;


// ─── PUNTO 2: Saneamiento en el cliente ──────────────────────────────────────
// escapeHTML convierte caracteres especiales de HTML en sus entidades seguras,
// evitando que contenido arbitrario se interprete como markup o código.
// Esto es la segunda línea de defensa: el servidor ya validó la entrada,
// pero nunca se debe confiar ciegamente en los datos que vienen de la red.
var PERSONAJES_VALIDOS = ['spiderman', 'ironman', 'wolverine', 'thor', 'hulk'];

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}


// ===== Código de la aplicación

function crearMensajeHTML(mensaje, personaje) {

    // Solo se aceptan personajes de la lista blanca para evitar rutas
    // de imagen arbitrarias y valores inyectados.
    if (!PERSONAJES_VALIDOS.includes(personaje)) return;

    var content = `
    <li class="animated fadeIn fast">
        <div class="avatar">
            <img src="img/avatars/${personaje}.jpg" alt="${personaje}">
        </div>
        <div class="bubble-container">
            <div class="bubble">
                <h3>@${escapeHTML(personaje)}</h3>
                <br/>
                ${escapeHTML(mensaje)}
            </div>

            <div class="arrow"></div>
        </div>
    </li>
    `;

    timeline.prepend(content);
    cancelarBtn.click();

}


// Globals
function logIn(ingreso) {

    if (ingreso) {
        nuevoBtn.removeClass('oculto');
        salirBtn.removeClass('oculto');
        timeline.removeClass('oculto');
        avatarSel.addClass('oculto');
        modalAvatar.attr('src', 'img/avatars/' + usuario + '.jpg');
    } else {
        nuevoBtn.addClass('oculto');
        salirBtn.addClass('oculto');
        timeline.addClass('oculto');
        avatarSel.removeClass('oculto');

        titulo.text('Seleccione Personaje');
    }

}


// Selección de personaje
avatarBtns.on('click', function () {

    usuario = $(this).data('user');

    titulo.text('@' + usuario);

    logIn(true);

});

// Botón de salir
salirBtn.on('click', function () {
    logIn(false);
});

// Botón de nuevo mensaje
nuevoBtn.on('click', function () {

    modal.removeClass('oculto');
    modal.animate({
        marginTop: '-=1000px',
        opacity: 1
    }, 200);

});


// Botón de cancelar mensaje
cancelarBtn.on('click', function () {
    if (!modal.hasClass('oculto')) {
        modal.animate({
            marginTop: '+=1000px',
            opacity: 0
        }, 200, function () {
            modal.addClass('oculto');
            txtMensaje.val('');
        });
    }
});

// Botón de enviar mensaje
postBtn.on('click', function () {

    var mensaje = txtMensaje.val().trim();

    // PUNTO 2: Validación en cliente — longitud mínima y máxima
    if (mensaje.length === 0) {
        cancelarBtn.click();
        return;
    }
    if (mensaje.length > 500) {
        alert('El mensaje no puede superar 500 caracteres.');
        return;
    }

    var data = {
        mensaje: mensaje,
        user:    usuario
    };

    fetch('api', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data)
    })
    .then(res => res.json())
    .then(res => {
        if (!res.ok) {
            console.warn('Error del servidor:', res.errores);
        }
    })
    .catch(err => console.log('app.js error:', err));

    crearMensajeHTML(mensaje, usuario);

});


// Obtener mensajes del servidor
function getMensajes() {

    fetch('api')
        .then(res => res.json())
        .then(posts => {

            console.log(posts);
            posts.forEach(post =>
                crearMensajeHTML(post.mensaje, post.user));

        });

}

getMensajes();


// Detectar cambios de conexión
function isOnline() {

    if (navigator.onLine) {
        $.mdtoast('Online', {
            interaction:        true,
            interactionTimeout: 1000,
            actionText:         'OK!'
        });
    } else {
        $.mdtoast('Offline', {
            interaction: true,
            actionText:  'OK',
            type:        'warning'
        });
    }

}

window.addEventListener('online',  isOnline);
window.addEventListener('offline', isOnline);

isOnline();


// Notificaciones
function verificaSuscripcion(activadas) {

    var statusLabel = $('#notif-status');
    var permiso     = Notification.permission;

    statusLabel.text('Status: ' + permiso.toUpperCase());

    if (permiso === 'granted') {
        statusLabel.css('color', '#2ecc71');
    } else if (permiso === 'denied') {
        statusLabel.css('color', '#e74c3c');
    } else {
        statusLabel.css('color', 'gold');
    }

    if (activadas) {
        btnActivadas.removeClass('oculto');
        btnDesactivadas.addClass('oculto');
    } else {
        btnActivadas.addClass('oculto');
        btnDesactivadas.removeClass('oculto');
    }

}


async function enviarNotificacion() {

    if (!swReg) {
        console.log('No hay registro de Service Worker');
        return;
    }
    if (!('Notification' in window)) {
        console.log('Este navegador no soporta notificaciones');
        return;
    }
    if (Notification.permission !== 'granted') {
        console.log('No hay permiso para mostrar notificaciones');
        return;
    }
    try {
        await swReg.showNotification('Notificación de prueba', {
            body:             'Las notificaciones funcionan correctamente en Chrome',
            icon:             'img/icons/icon-192x192.png',
            badge:            'img/favicon.ico',
            data:             { url: '/index.html' },
            requireInteraction: true
        });
    } catch (err) {
        console.log('Error mostrando notificación de prueba:', err);
    }

}

async function solicitarPermisoNotificaciones() {

    if (!('Notification' in window)) {
        console.log('Este navegador no soporta notificaciones');
        return false;
    }
    if (Notification.permission === 'granted')  return true;
    if (Notification.permission === 'denied')   return false;

    const permiso = await Notification.requestPermission();
    return permiso === 'granted';
}


// Get Key
function getPublicKey() {

    return fetch('api/key')
        .then(res => res.arrayBuffer())
        .then(key => new Uint8Array(key));

}


btnDesactivadas.on('click', async function () {

    try {
        if (!swReg) {
            console.log('No hay registro de SW');
            return;
        }

        const permitido = await solicitarPermisoNotificaciones();

        if (!permitido) {
            console.log('El usuario no concedió permisos');
            return;
        }

        const key = await getPublicKey();

        const subscription = await swReg.pushManager.subscribe({
            userVisibleOnly:      true,
            applicationServerKey: key
        });

        await fetch('api/subscribe', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify(subscription)
        });

        verificaSuscripcion(subscription);

    } catch (err) {
        console.error('Error al activar notificaciones push:', err);
    }

});


function cancelarSuscripcion() {

    swReg.pushManager.getSubscription().then(subs => {
        subs.unsubscribe().then(() => verificaSuscripcion(false));
    });

}

btnActivadas.on('click', function () {
    cancelarSuscripcion();
});
