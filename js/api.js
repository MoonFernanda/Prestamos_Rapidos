/* =====================================================================
   Cliente de la API REST: guarda el token JWT y lo envía en cada petición.
   ===================================================================== */

const RUTA_INICIO = {
  ROLE_CLIENTE: 'cliente/inicio.html',
  ROLE_ANALISTA: 'analista/panel.html',
  ROLE_APROBADOR: 'aprobador/panel.html',
  ROLE_ADMIN: 'admin/panel.html'
};

const Auth = {
  /** "Recordarme" guarda la sesión en localStorage; si no, solo dura la pestaña. */
  guardar(respuestaLogin, recordar) {
    Auth.salir();
    const almacen = recordar ? localStorage : sessionStorage;
    almacen.setItem('ca_token', respuestaLogin.token);
    almacen.setItem('ca_usuario', JSON.stringify(respuestaLogin.usuario));
  },
  token() {
    return sessionStorage.getItem('ca_token') || localStorage.getItem('ca_token');
  },
  usuario() {
    const u = sessionStorage.getItem('ca_usuario') || localStorage.getItem('ca_usuario');
    return u ? JSON.parse(u) : null;
  },
  salir() {
    ['ca_token', 'ca_usuario'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
  }
};

class ApiError extends Error {
  constructor(status, cuerpo) {
    super((cuerpo && cuerpo.error) || 'Ocurrió un error inesperado');
    this.status = status;
    this.codigo = cuerpo && cuerpo.codigo;
    this.detalles = (cuerpo && cuerpo.detalles) || [];
  }
}

/** Prefijo de rutas relativas: "" en la raíz, "../" en subcarpetas. */
function base() {
  return (document.body && document.body.dataset.base) || '';
}

/**
 * Llamada a la API.
 *  - body objeto  -> se envía como JSON
 *  - body FormData -> se envía como multipart/form-data (archivos)
 *  - opciones.blob -> devuelve { blob, nombre } en lugar de JSON (ver documentos)
 */
async function api(ruta, opciones = {}) {
  const { method = 'GET', body, blob = false } = opciones;
  const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = { Accept: blob ? '*/*' : 'application/json' };
  if (body !== undefined && !esFormData) headers['Content-Type'] = 'application/json';
  const token = Auth.token();
  if (token) headers.Authorization = 'Bearer ' + token;

  let respuesta;
  try {
    respuesta = await fetch(API_URL + ruta, {
      method,
      headers,
      body: body === undefined ? undefined : (esFormData ? body : JSON.stringify(body))
    });
  } catch (e) {
    throw new ApiError(0, {
      error: 'No se pudo conectar con el backend en ' + API_URL + '. Verifica que Spring Boot esté ejecutándose.',
      codigo: 'SIN_CONEXION'
    });
  }

  if (blob && respuesta.ok) {
    const disposicion = respuesta.headers.get('Content-Disposition') || '';
    const m = disposicion.match(/filename\*=UTF-8''([^;]+)/i) || disposicion.match(/filename="?([^";]+)"?/i);
    return { blob: await respuesta.blob(), nombre: m ? decodeURIComponent(m[1]) : 'documento' };
  }

  const texto = await respuesta.text();
  let datos = null;
  if (texto) {
    try { datos = JSON.parse(texto); } catch (e) { datos = null; }
  }

  // Token vencido o inválido: volver al login
  // Las rutas /api/auth/* (login, 2FA, me) manejan su propio 401: p. ej. "código incorrecto"
  if (respuesta.status === 401 && !ruta.startsWith('/api/auth/')) {
    Auth.salir();
    window.location.href = base() + 'index.html?sesion=expirada';
    throw new ApiError(401, datos);
  }
  if (!respuesta.ok) throw new ApiError(respuesta.status, datos);
  return datos;
}
