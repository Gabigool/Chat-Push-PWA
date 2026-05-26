// imports
importScripts('https://cdn.jsdelivr.net/npm/pouchdb@7.0.0/dist/pouchdb.min.js')

importScripts('js/sw-db.js');
importScripts('js/sw-utils.js');


const STATIC_CACHE    = 'static-v2';
const DYNAMIC_CACHE   = 'dynamic-v1';
const INMUTABLE_CACHE = 'inmutable-v1';


const APP_SHELL = [
    '/',
    'index.html',
    'css/style.css',
    'img/favicon.ico',
    'img/avatars/hulk.jpg',
    'img/avatars/ironman.jpg',
    'img/avatars/spiderman.jpg',
    'img/avatars/thor.jpg',
    'img/avatars/wolverine.jpg',
    'js/app.js',
    'js/sw-utils.js',
    'js/libs/plugins/mdtoast.min.js',
    'js/libs/plugins/mdtoast.min.css'
];

const APP_SHELL_INMUTABLE = [
    'https://fonts.googleapis.com/css?family=Quicksand:300,400',
    'https://fonts.googleapis.com/css?family=Lato:400,300',
    //'https://use.fontawesome.com/releases/v5.3.1/css/all.css',
    'https://cdnjs.cloudflare.com/ajax/libs/animate.css/3.7.0/animate.css',
    'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.3.1/jquery.min.js',
    'https://cdn.jsdelivr.net/npm/pouchdb@7.0.0/dist/pouchdb.min.js'
];



self.addEventListener('install', e => {


    const cacheStatic = caches.open( STATIC_CACHE ).then(cache => 
        cache.addAll( APP_SHELL ));

    const cacheInmutable = caches.open( INMUTABLE_CACHE ).then(cache => 
        cache.addAll( APP_SHELL_INMUTABLE ));



    e.waitUntil( Promise.all([ cacheStatic, cacheInmutable ])  );

});


self.addEventListener('activate', e => {

    const respuesta = caches.keys().then( keys => {

        keys.forEach( key => {

            if (  key !== STATIC_CACHE && key.includes('static') ) {
                return caches.delete(key);
            }

            if (  key !== DYNAMIC_CACHE && key.includes('dynamic') ) {
                return caches.delete(key);
            }

        });

    });

    e.waitUntil( respuesta );

});





self.addEventListener( 'fetch', e => {

    let respuesta;

    if ( e.request.url.includes('/api') ) {

        // return respuesta????
        respuesta = manejoApiMensajes( DYNAMIC_CACHE, e.request );

    } else {

        respuesta = caches.match( e.request ).then( res => {

            if ( res ) {
                
                actualizaCacheStatico( STATIC_CACHE, e.request, APP_SHELL_INMUTABLE );
                return res;
                
            } else {
    
                return fetch( e.request ).then( newRes => {
    
                    return actualizaCacheDinamico( DYNAMIC_CACHE, e.request, newRes );
    
                });
    
            }
    
        });

    }

    e.respondWith( respuesta );

});


// tareas asíncronas
self.addEventListener('sync', e => {

    console.log('SW: Sync');

    if ( e.tag === 'nuevo-post' ) {

        // postear a BD cuando hay conexión
        const respuesta = postearMensajes();
        
        e.waitUntil( respuesta );
    }

});

// Escuchar PUSH
self.addEventListener('push', e => {

    const data = JSON.parse(e.data.text());

    const title = data.titulo || 'Nuevo mensaje';

    const options = {
        body: data.cuerpo || 'Tienes un nuevo mensaje',
        
        icon: `img/avatars/${data.usuario}.jpg`,
        badge: 'img/favicon.ico',
        
        image: 'https://vignette.wikia.nocookie.net/marvelcinematicuniverse/images/5/5b/Torre_de_los_Avengers.png/revision/latest?cb=20150626220613&path-prefix=es',

        // Agrupa notificaciones: si llega otra con el mismo tag, reemplaza esta
        tag: `mensaje-${data.usuario}`,

        // Con renotify: true + mismo tag → re-notifica aunque ya exista una
        renotify: true,

        // Mantiene la notificación abierta hasta que el usuario interactúe (desktop)
        requireInteraction: true,

        // Si true, no reproduce sonido ni vibración
        silent: false,

        // Timestamp personalizado (se muestra en la notificación)
        timestamp: Date.now(),

        // ── Texto y dirección ───────────────────────────────
        dir: 'ltr',   // 'ltr' | 'rtl' | 'auto'
        lang: 'es',

        // ── Vibración (solo móvil, ignorado en desktop) ─────
        vibrate: [125, 75, 125, 275, 200, 275, 125, 75, 125],

        // ── Datos arbitrarios (accesibles en notificationclick) ─
        data: {
            url: '/',
            usuario: data.usuario,
            mensajeId: data.id || null,
            timestamp: Date.now()
        },

        actions: [
            {
                action: 'ver-mensaje',
                title: 'Ver mensaje',
                icon: `img/avatars/${data.usuario}.jpg`
            },
            {
                action: 'descartar',
                title: 'Descartar',
                icon: 'img/icons/cerrar.png'
            }
        ]
    };

    e.waitUntil(self.registration.showNotification(title, options));
});


// Cierra la notificacion
self.addEventListener('notificationclose', e => {
    console.log('Notificación cerrada', e);
});


/* self.addEventListener('notificationclick', e => {


    const notificacion = e.notification;
    const accion = e.action;


    console.log({ notificacion, accion });
    // console.log(notificacion);
    // console.log(accion);
    

    const respuesta = clients.matchAll()
    .then( clientes => {

        let cliente = clientes.find( c => {
            return c.visibilityState === 'visible';
        });

        if ( cliente !== undefined ) {
            cliente.navigate( notificacion.data.url );
            cliente.focus();
        } else {
            clients.openWindow( notificacion.data.url );
        }

        return notificacion.close();

    });

    e.waitUntil( respuesta );


}); */

self.addEventListener('notificationclick', e => {
    const notificacion = e.notification;
    const accion = e.action;
    const data = notificacion.data;

    notificacion.close();

    // Según el botón pulsado
    if (accion === 'descartar') {
        // Solo cierra, sin navegar
        return;
    }

    // 'ver-mensaje' o clic directo en la notificación
    const urlDestino = accion === 'ver-mensaje'
        ? `/?usuario=${data.usuario}&msg=${data.mensajeId}`
        : data.url || '/';

    const respuesta = clients.matchAll({
        type: 'window',
        includeUncontrolled: true
    }).then(clientes => {
        for (const cliente of clientes) {
            if (cliente.url.includes(urlDestino) && 'focus' in cliente) {
                return cliente.focus();
            }
        }
        if (clients.openWindow) {
            return clients.openWindow(urlDestino);
        }
    });

    e.waitUntil(respuesta);
});