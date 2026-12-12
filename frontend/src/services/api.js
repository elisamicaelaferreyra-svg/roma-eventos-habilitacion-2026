const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

function getAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseApiResponse(res, fallbackMsg = 'Error inesperado del servidor.') {
  const text = await res.text();
  try {
    const data = text ? JSON.parse(text) : {};
    return {
      status: res.status,
      ...data,
      success: typeof data.success === 'boolean' ? data.success : res.ok
    };
  } catch {
    return {
      success: false,
      status: res.status,
      etapa: 'servidor',
      message: `${fallbackMsg} (HTTP ${res.status})`
    };
  }
}

export const api = {
  // Salud del servidor y tipo de almacenamiento
  getHealth: async () => {
    const res = await fetch(`${API_BASE}/health`);
    return parseApiResponse(res, 'No se pudo verificar el estado del servidor');
  },

  // Auth
  login: async (email, password) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return res.json();
  },
  verifySession: async () => {
    const token = localStorage.getItem('token');
    if (!token) return { success: false, status: 401 };
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeader()
    });
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return { status: res.status, ...data };
    } catch {
      return { success: false, status: res.status };
    }
  },

  // Turnos
  getTurnos: async (todos = false) => {
    const res = await fetch(`${API_BASE}/turnos?todos=${todos}`);
    return res.json();
  },
  updateTurno: async (id, turnoData) => {
    const res = await fetch(`${API_BASE}/turnos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(turnoData)
    });
    return res.json();
  },

  // Productos
  getProductos: async (todos = false) => {
    const res = await fetch(`${API_BASE}/productos?todos=${todos}`);
    return res.json();
  },
  createProducto: async (data) => {
    const res = await fetch(`${API_BASE}/productos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  updateProducto: async (id, data) => {
    const res = await fetch(`${API_BASE}/productos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  // Presupuestos
  calcularPresupuesto: async (turno_id, adicionales) => {
    const res = await fetch(`${API_BASE}/presupuestos/calcular`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turno_id, adicionales })
    });
    return res.json();
  },
  generarBlobPdfPresupuesto: async (presupuestoData) => {
    const res = await fetch(`${API_BASE}/presupuestos/descargar-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(presupuestoData)
    });
    if (!res.ok) throw new Error('Error al descargar PDF');
    return res.blob();
  },
  descargarPdfPresupuesto: async (presupuestoData) => {
    const blob = await api.generarBlobPdfPresupuesto(presupuestoData);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Presupuesto_${presupuestoData.turno_id || 'Quincho'}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // Calendario
  getDisponibilidad: async () => {
    const res = await fetch(`${API_BASE}/calendario/disponibilidad`);
    return res.json();
  },
  crearBloqueo: async (bloqueoData) => {
    const res = await fetch(`${API_BASE}/calendario/bloquear`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(bloqueoData)
    });
    return res.json();
  },
  actualizarBloqueo: async (id, bloqueoData) => {
    const res = await fetch(`${API_BASE}/calendario/bloquear/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(bloqueoData)
    });
    return res.json();
  },
  eliminarBloqueo: async (id) => {
    const res = await fetch(`${API_BASE}/calendario/bloquear/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    return res.json();
  },

  // Reservas
  crearReserva: async (reservaData) => {
    const res = await fetch(`${API_BASE}/reservas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reservaData)
    });
    return res.json();
  },
  getReservaPorCodigo: async (codigo) => {
    const res = await fetch(`${API_BASE}/reservas/codigo/${codigo}`);
    return res.json();
  },
  getReservas: async (estado = '') => {
    const query = estado ? `?estado=${estado}` : '';
    const res = await fetch(`${API_BASE}/reservas${query}`, {
      headers: getAuthHeader()
    });
    return res.json();
  },
  actualizarEstadoReserva: async (id, estado, extra = {}) => {
    const res = await fetch(`${API_BASE}/reservas/${id}/estado`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify({ estado, ...extra })
    });
    return res.json();
  },
  getReportesReservas: async ({ categoria = '', desde = '', hasta = '' } = {}) => {
    const params = new URLSearchParams();
    if (categoria) params.append('categoria', categoria);
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    const res = await fetch(`${API_BASE}/reservas/reportes?${params.toString()}`, {
      headers: getAuthHeader()
    });
    return res.json();
  },
  descargarPdfReportes: async ({ categoria = '', desde = '', hasta = '' } = {}) => {
    const params = new URLSearchParams();
    if (categoria) params.append('categoria', categoria);
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    const res = await fetch(`${API_BASE}/reservas/reportes/pdf?${params.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error('Error al descargar PDF de reporte');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reporte_Eventos_RomaEventos_${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },
  getEstadisticasAnuales: async (anio) => {
    const query = anio ? `?anio=${encodeURIComponent(anio)}` : '';
    const res = await fetch(`${API_BASE}/reservas/estadisticas${query}`, {
      headers: getAuthHeader()
    });
    return res.json();
  },
  registrarPago: async (reservaId, pagoData) => {
    const res = await fetch(`${API_BASE}/reservas/${reservaId}/pagos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(pagoData)
    });
    return res.json();
  },
  descargarPdfReserva: async (id, codigo) => {
    const res = await fetch(`${API_BASE}/reservas/${id}/pdf`);
    if (!res.ok) throw new Error('Error al descargar comprobante PDF');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Comprobante_${codigo || id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  // Manejo de Caja (Ingresos y Egresos)
  getCaja: async ({ tipo = '', categoria = '', metodo_pago = '', desde = '', hasta = '' } = {}) => {
    const params = new URLSearchParams();
    if (tipo) params.append('tipo', tipo);
    if (categoria) params.append('categoria', categoria);
    if (metodo_pago) params.append('metodo_pago', metodo_pago);
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    const res = await fetch(`${API_BASE}/caja?${params.toString()}`, {
      headers: getAuthHeader()
    });
    return parseApiResponse(res, 'Error al consultar los movimientos de caja');
  },
  crearMovimientoCaja: async (movData) => {
    const res = await fetch(`${API_BASE}/caja`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(movData)
    });
    return parseApiResponse(res, 'Error al guardar el movimiento en caja');
  },
  eliminarMovimientoCaja: async (id) => {
    const res = await fetch(`${API_BASE}/caja/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    return parseApiResponse(res, 'Error al eliminar el movimiento de caja');
  },
  descargarPdfCaja: async ({ tipo = '', categoria = '', metodo_pago = '', desde = '', hasta = '' } = {}) => {
    const params = new URLSearchParams();
    if (tipo) params.append('tipo', tipo);
    if (categoria) params.append('categoria', categoria);
    if (metodo_pago) params.append('metodo_pago', metodo_pago);
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    const res = await fetch(`${API_BASE}/caja/pdf?${params.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error('Error al descargar PDF de caja');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Caja_RomaEventos_${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  // Backup y Restauración de Base de Datos
  getBackupTablas: async () => {
    const res = await fetch(`${API_BASE}/backup/tablas`, {
      headers: getAuthHeader()
    });
    return res.json();
  },
  descargarBackup: async (formato = 'sql', tabla = 'TODAS') => {
    const params = new URLSearchParams({ formato, tabla });
    const res = await fetch(`${API_BASE}/backup/exportar?${params.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error('Error al descargar el backup');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fechaTag = new Date().toISOString().slice(0, 10);
    a.download = `Backup_RomaEventos_${tabla}_${fechaTag}.${formato}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },
  restaurarBackup: async (backupPayload) => {
    const res = await fetch(`${API_BASE}/backup/restaurar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(backupPayload)
    });
    return res.json();
  },

  // Fotos Carrusel
  getFotos: async (todos = false) => {
    const res = await fetch(`${API_BASE}/fotos?todos=${todos}`);
    return parseApiResponse(res, 'Error al consultar las fotos del carrusel');
  },
  uploadFotoCloudinaryDirecto: async (file) => {
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
    if (!cloudName || !uploadPreset) {
      return null;
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'romaeventos');

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data.error?.message || 'Error al subir la imagen a Cloudinary.');
    }
    return data.secure_url;
  },
  createFoto: async (payload) => {
    const esFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
    const res = await fetch(`${API_BASE}/fotos`, {
      method: 'POST',
      headers: esFormData
        ? getAuthHeader()
        : {
            'Content-Type': 'application/json',
            ...getAuthHeader()
          },
      body: esFormData ? payload : JSON.stringify(payload)
    });
    return parseApiResponse(
      res,
      'Error del servidor al subir la imagen. Verificá que la imagen no sea demasiado pesada o que el backend esté activo.'
    );
  },
  updateFoto: async (id, fotoData) => {
    const res = await fetch(`${API_BASE}/fotos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(fotoData)
    });
    return parseApiResponse(res, 'Error del servidor al actualizar la foto');
  },
  deleteFoto: async (id) => {
    const res = await fetch(`${API_BASE}/fotos/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    return parseApiResponse(res, 'Error del servidor al eliminar la foto');
  }
};
