const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

function getAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const api = {
  // Auth
  login: async (email, password) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return res.json();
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
  descargarPdfPresupuesto: async (presupuestoData) => {
    const res = await fetch(`${API_BASE}/presupuestos/descargar-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(presupuestoData)
    });
    if (!res.ok) throw new Error('Error al descargar PDF');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Presupuesto_${presupuestoData.turno_id || 'Quincho'}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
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
  actualizarEstadoReserva: async (id, estado) => {
    const res = await fetch(`${API_BASE}/reservas/${id}/estado`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify({ estado })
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

  // Fotos Carrusel
  getFotos: async (todos = false) => {
    const res = await fetch(`${API_BASE}/fotos?todos=${todos}`);
    return res.json();
  },
  createFoto: async (fotoData) => {
    const res = await fetch(`${API_BASE}/fotos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader()
      },
      body: JSON.stringify(fotoData)
    });
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return { status: res.status, ...data };
    } catch {
      return { success: false, status: res.status, message: `Error del servidor (${res.status}). Verificá que la imagen no sea demasiado pesada o que el backend esté activo.` };
    }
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
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return { status: res.status, ...data };
    } catch {
      return { success: false, status: res.status, message: `Error del servidor (${res.status}) al actualizar la foto.` };
    }
  },
  deleteFoto: async (id) => {
    const res = await fetch(`${API_BASE}/fotos/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const text = await res.text();
    try {
      const data = JSON.parse(text);
      return { status: res.status, ...data };
    } catch {
      return { success: false, status: res.status, message: `Error del servidor (${res.status}) al eliminar la foto.` };
    }
  }
};
