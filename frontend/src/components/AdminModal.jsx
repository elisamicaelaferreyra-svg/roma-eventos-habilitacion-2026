import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Clock, Package, Calendar, DollarSign, LogOut, Save, Plus, Trash2, CheckCircle2, AlertCircle, Image as ImageIcon, Lock, Upload, Wallet, FileBarChart2, Database, ArrowLeft, Pencil } from 'lucide-react';
import { api } from '../services/api';
import AdminReportesTab from './admin/AdminReportesTab';
import AdminCajaTab from './admin/AdminCajaTab';
import AdminBackupTab from './admin/AdminBackupTab';

export default function AdminModal({ onClose, onDataUpdated, isPage = false }) {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  });
  const [sesionVerificada, setSesionVerificada] = useState(false);
  const [verificandoSesion, setVerificandoSesion] = useState(() => Boolean(localStorage.getItem('token')));

  // Login form (sin credenciales precargadas)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loadingLogin, setLoadingLogin] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState('reservas'); // reservas, fotos, turnos, productos, bloqueos

  // Data states
  const [turnos, setTurnos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [reservasCalendario, setReservasCalendario] = useState([]);
  const [bloqueos, setBloqueos] = useState([]);
  const [fotos, setFotos] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [mensaje, setMensaje] = useState(null);

  // New Photo form (únicamente subida directa de archivos desde dispositivo)
  const [nuevaFotoTitulo, setNuevaFotoTitulo] = useState('');
  const [nuevaFotoDesc, setNuevaFotoDesc] = useState('');
  const [archivoFoto, setArchivoFoto] = useState(null);
  const [previewFotoUrl, setPreviewFotoUrl] = useState('');
  const [nuevaFotoOrden, setNuevaFotoOrden] = useState(1);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [procesandoArchivo, setProcesandoArchivo] = useState(false);
  const [confirmacionSalida, setConfirmacionSalida] = useState(null); // 'cerrar_panel' | 'cerrar_sesion' | null
  const [cambiosPendientes, setCambiosPendientes] = useState(false);
  const [storageMode, setStorageMode] = useState('unknown');
  const [cloudinaryActivo, setCloudinaryActivo] = useState(false);
  const [fotoFeedback, setFotoFeedback] = useState(null);

  // New & Edit Block form
  const [nuevoBloqueoFecha, setNuevoBloqueoFecha] = useState('');
  const [nuevoBloqueoTurno, setNuevoBloqueoTurno] = useState('');
  const [nuevoBloqueoMotivo, setNuevoBloqueoMotivo] = useState('');
  const [bloqueoFeedback, setBloqueoFeedback] = useState(null);
  const [bloqueoEditando, setBloqueoEditando] = useState(null);
  const [editBloqueoFeedback, setEditBloqueoFeedback] = useState(null);

  // Payment form modal state
  const [reservaPago, setReservaPago] = useState(null);
  const [montoPago, setMontoPago] = useState('');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [comprobanteRef, setComprobanteRef] = useState('');

  // Rejection modal state
  const [reservaRechazo, setReservaRechazo] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');

  // Cargar datos del Admin
  const cargarDatos = async () => {
    try {
      const [resTurnos, resProd, resReservas, resDisp, resFotos, resHealth] = await Promise.all([
        api.getTurnos(true),
        api.getProductos(true),
        api.getReservas(filtroEstado),
        api.getDisponibilidad(),
        api.getFotos(true),
        api.getHealth().catch(() => null)
      ]);
      if (resTurnos.success) setTurnos(resTurnos.data);
      if (resProd.success) setProductos(resProd.data);
      if (resReservas.success && filtroEstado !== 'BLOQUEADO') setReservas(resReservas.data);
      if (filtroEstado === 'BLOQUEADO') setReservas([]);
      if (resDisp.success) {
        setBloqueos(resDisp.data.bloqueos || []);
        setReservasCalendario(resDisp.data.reservas || []);
      }
      if (resFotos.success) {
        const listaFotos = resFotos.data || [];
        setFotos(listaFotos);
        try {
          const activas = listaFotos.filter(f => f.activo !== false);
          if (activas.length > 0) {
            localStorage.setItem('romaeventos_fotos_cache', JSON.stringify(activas));
          } else {
            localStorage.removeItem('romaeventos_fotos_cache');
          }
        } catch {
          // Ignorar error de localStorage
        }
      } else {
        setMensaje({
          tipo: 'error',
          texto: resFotos.message || 'No se pudieron cargar las fotos desde el servidor.'
        });
      }
      if (resHealth?.storage) {
        setStorageMode(resHealth.storage);
      }
      if (typeof resHealth?.cloudinary === 'boolean') {
        setCloudinaryActivo(
          resHealth.cloudinary ||
          Boolean(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME && import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET)
        );
      }
    } catch (err) {
      console.error('Error cargando datos de admin:', err);
    }
  };

  useEffect(() => {
    let cancelado = false;
    const validar = async () => {
      if (!token) {
        setSesionVerificada(false);
        setVerificandoSesion(false);
        return;
      }
      if (sesionVerificada) {
        cargarDatos();
        return;
      }
      setVerificandoSesion(true);
      try {
        const res = await api.verifySession();
        if (cancelado) return;
        if (res.success && res.user?.rol === 'ADMIN') {
          setUser(res.user);
          localStorage.setItem('user', JSON.stringify(res.user));
          setSesionVerificada(true);
        } else {
          handleLogout();
        }
      } catch {
        if (!cancelado) {
          handleLogout();
        }
      } finally {
        if (!cancelado) setVerificandoSesion(false);
      }
    };
    validar();
    return () => { cancelado = true; };
  }, [token]);

  useEffect(() => {
    if (token && sesionVerificada) {
      cargarDatos();
    }
  }, [sesionVerificada, filtroEstado]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoadingLogin(true);

    try {
      const res = await api.login(email.trim(), password);
      if (res.success && res.token && res.user?.rol === 'ADMIN') {
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
        setSesionVerificada(true);
        setToken(res.token);
        setUser(res.user);
        setPassword('');
      } else {
        setLoginError(res.message || 'Credenciales inválidas o sin permisos de administrador.');
      }
    } catch (err) {
      setLoginError('Error de conexión al autenticar.');
    } finally {
      setLoadingLogin(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setSesionVerificada(false);
    setCambiosPendientes(false);
    setConfirmacionSalida(null);
  };

  // Guardar cambios de un turno (Admin)
  const handleGuardarTurno = async (turno) => {
    try {
      const res = await api.updateTurno(turno.id, turno);
      if (res.success) {
        setCambiosPendientes(false);
        setMensaje({ tipo: 'exito', texto: `Turno "${turno.nombre}" actualizado correctamente. Seguís operando como Administrador.` });
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        setMensaje({ tipo: 'error', texto: res.message });
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al actualizar el turno.' });
    }
  };

  // Guardar cambios de un producto adicional
  const handleGuardarProducto = async (prod) => {
    try {
      const res = await api.updateProducto(prod.id, prod);
      if (res.success) {
        setCambiosPendientes(false);
        setMensaje({ tipo: 'exito', texto: `Adicional "${prod.nombre}" guardado correctamente. Seguís como Administrador.` });
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        setMensaje({ tipo: 'error', texto: res.message });
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al actualizar el producto.' });
    }
  };

  // Guardar todos los adicionales juntos y seguir como Admin
  const handleGuardarTodosProductos = async () => {
    try {
      await Promise.all(productos.map(p => api.updateProducto(p.id, p)));
      setCambiosPendientes(false);
      setMensaje({ tipo: 'exito', texto: '¡Todos los adicionales fueron guardados! Seguís conectado como Administrador.' });
      await cargarDatos();
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al guardar todos los adicionales.' });
    }
  };

  // Cambiar estado de una reserva
  const handleCambiarEstado = async (reservaId, nuevoEstado, extra = {}) => {
    try {
      const res = await api.actualizarEstadoReserva(reservaId, nuevoEstado, extra);
      if (res.success) {
        setMensaje({ tipo: 'exito', texto: `Reserva actualizada a "${nuevoEstado}".` });
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        setMensaje({ tipo: 'error', texto: res.message || 'No se pudo cambiar el estado.' });
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al cambiar estado.' });
    }
  };

  // Confirmar rechazo/cancelación con motivo obligatorio
  const handleConfirmarRechazoSubmit = async (e) => {
    e.preventDefault();
    if (!reservaRechazo || !motivoRechazo.trim()) {
      setMensaje({ tipo: 'error', texto: 'Debés escribir el motivo del rechazo o cancelación.' });
      return;
    }
    await handleCambiarEstado(reservaRechazo.id, 'RECHAZADA', { motivo_rechazo: motivoRechazo.trim() });
    setReservaRechazo(null);
    setMotivoRechazo('');
  };

  // El dueño confirma que tiene la seña en efectivo en su poder y pasa el estado a RESERVADO
  const handleMarcarComoReservado = async (reserva) => {
    const senaSugerida = Math.round(parseFloat(reserva.total_general) * 0.30);
    const montoStr = window.prompt(
      `¿Confirmar que el dueño tiene en su poder la plata de la seña en EFECTIVO para la reserva ${reserva.codigo_reserva} de ${reserva.cliente_nombre}?\n\nIngrese el monto de la seña recibido en efectivo:`,
      senaSugerida
    );
    if (!montoStr) return;

    const montoNum = parseFloat(montoStr);
    if (isNaN(montoNum) || montoNum <= 0) {
      alert('Por favor ingrese un monto numérico válido.');
      return;
    }

    try {
      // 1. Registrar pago en efectivo
      await api.registrarPago(reserva.id, {
        monto: montoNum,
        metodo_pago: 'EFECTIVO',
        comprobante_ref: 'SEÑA_EFECTIVO_RECIBIDA_EN_MANO',
        notas: 'Seña en efectivo recibida en mano por el dueño de RomaEventos.'
      });
      // 2. Actualizar estado a RESERVADO
      const res = await api.actualizarEstadoReserva(reserva.id, 'RESERVADO');
      if (res.success) {
        setMensaje({ tipo: 'exito', texto: `¡Reserva ${reserva.codigo_reserva} marcada como RESERVADO! Se registró el pago de seña en efectivo por $${montoNum.toLocaleString('es-AR')}.` });
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al cambiar estado a RESERVADO.' });
    }
  };

  // Cambiar reserva pendiente a OCUPADO y bloquear la fecha/turno en el calendario
  const handleMarcarComoOcupado = async (reserva) => {
    if (!window.confirm(`¿Cambiar la reserva ${reserva.codigo_reserva} (${reserva.cliente_nombre}) a estado OCUPADO?\n\nEsto bloqueará la fecha ${reserva.fecha_evento?.slice(0, 10)} (${reserva.turno_nombre}) en el calendario para que nadie más pueda usarla.`)) {
      return;
    }
    try {
      const res = await api.actualizarEstadoReserva(reserva.id, 'OCUPADO');
      if (res.success) {
        setMensaje({
          tipo: 'exito',
          texto: `¡Reserva ${reserva.codigo_reserva} pasada a OCUPADO! La fecha ${reserva.fecha_evento?.slice(0, 10)} quedó bloqueada en el calendario.`
        });
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        setMensaje({ tipo: 'error', texto: res.message || 'No se pudo actualizar a OCUPADO.' });
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al cambiar estado a OCUPADO.' });
    }
  };

  // Limpiar selección de archivo local
  const limpiarArchivoSeleccionado = () => {
    setArchivoFoto(null);
    setPreviewFotoUrl('');
    setCambiosPendientes(false);
  };

  // Cargar y optimizar archivo local (File) desde galería o computadora
  const handleArchivoFoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      const errObj = { tipo: 'error', texto: 'Seleccioná un archivo de imagen válido (JPG, PNG o WEBP).' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
      e.target.value = '';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      const errObj = { tipo: 'error', texto: 'La imagen supera 15 MB. Seleccioná una imagen más liviana.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
      e.target.value = '';
      return;
    }

    setProcesandoArchivo(true);
    setMensaje(null);
    setFotoFeedback(null);

    const nombreBase = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Foto RomaEventos';
    if (!nuevaFotoTitulo.trim()) {
      setNuevaFotoTitulo(nombreBase);
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      const img = new Image();
      img.onload = () => {
        try {
          const MAX_WIDTH = 1200;
          let { width, height } = img;
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                const fileOptimizado = new File([blob], `${nombreBase}.jpg`, { type: 'image/jpeg' });
                setArchivoFoto(fileOptimizado);
                setPreviewFotoUrl(canvas.toDataURL('image/jpeg', 0.80));
              } else {
                setArchivoFoto(file);
                setPreviewFotoUrl(dataUrl);
              }
              setCambiosPendientes(true);
              setProcesandoArchivo(false);
            },
            'image/jpeg',
            0.80
          );
        } catch {
          setArchivoFoto(file);
          setPreviewFotoUrl(dataUrl);
          setCambiosPendientes(true);
          setProcesandoArchivo(false);
        }
      };
      img.onerror = () => {
        setArchivoFoto(file);
        setPreviewFotoUrl(dataUrl);
        setCambiosPendientes(true);
        setProcesandoArchivo(false);
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      const errObj = { tipo: 'error', texto: 'No se pudo leer el archivo seleccionado.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
      setProcesandoArchivo(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Subir archivo (FormData / Cloudinary) y guardar URL resultante en la base de datos
  const handleAgregarFoto = async (e) => {
    e.preventDefault();
    if (!archivoFoto) {
      const errObj = { tipo: 'error', texto: 'Elegí un archivo de foto desde tu dispositivo antes de guardar.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
      return;
    }
    setSubiendoFoto(true);
    setMensaje(null);
    setFotoFeedback(null);

    try {
      const tituloFinal = nuevaFotoTitulo.trim() || 'Predio RomaEventos';
      const descFinal = nuevaFotoDesc.trim();
      const ordenFinal = parseInt(nuevaFotoOrden, 10) || (fotos.length + 1);

      let res;
      // Si el frontend tiene preset sin firmar de Cloudinary, subir directo y enviar solo secure_url al backend
      const tienePresetFrontend = Boolean(
        import.meta.env.VITE_CLOUDINARY_CLOUD_NAME && import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
      );

      if (tienePresetFrontend) {
        let secureUrl;
        try {
          secureUrl = await api.uploadFotoCloudinaryDirecto(archivoFoto);
        } catch (cloudErr) {
          const errObj = { tipo: 'error', texto: `Error al subir a Cloudinary: ${cloudErr.message}` };
          setMensaje(errObj);
          setFotoFeedback(errObj);
          return;
        }
        res = await api.createFoto({
          titulo: tituloFinal,
          descripcion: descFinal,
          imagen_url: secureUrl,
          orden: ordenFinal
        });
      } else {
        // Subida vía Multer + Cloudinary en el backend (FormData)
        const formData = new FormData();
        formData.append('imagen', archivoFoto);
        formData.append('titulo', tituloFinal);
        formData.append('descripcion', descFinal);
        formData.append('orden', String(ordenFinal));
        res = await api.createFoto(formData);
      }

      if (res.success) {
        const okObj = {
          tipo: 'exito',
          texto: res.message || '¡Foto subida y guardada correctamente en el carrusel!'
        };
        setMensaje(okObj);
        setFotoFeedback(okObj);
        setNuevaFotoTitulo('');
        setNuevaFotoDesc('');
        setArchivoFoto(null);
        setPreviewFotoUrl('');
        setNuevaFotoOrden(fotos.length + 2);
        setCambiosPendientes(false);
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        if (res.status === 401) {
          handleLogout();
        }
        const prefijo =
          res.etapa === 'cloudinary'
            ? 'Error al subir la imagen a Cloudinary: '
            : res.etapa === 'database'
            ? 'Error al guardar en la base de datos: '
            : '';
        const errObj = {
          tipo: 'error',
          texto: res.message?.startsWith('Error') || res.message?.startsWith('Falló')
            ? res.message
            : `${prefijo}${res.message || 'No se pudo guardar la foto en el servidor.'}`
        };
        setMensaje(errObj);
        setFotoFeedback(errObj);
      }
    } catch (err) {
      const errObj = {
        tipo: 'error',
        texto: 'Error de conexión con el servidor al subir la foto. Verificá que el backend esté activo.'
      };
      setMensaje(errObj);
      setFotoFeedback(errObj);
    } finally {
      setSubiendoFoto(false);
    }
  };

  // Actualizar una foto del carrusel
  const handleGuardarFoto = async (foto) => {
    setFotoFeedback(null);
    try {
      const res = await api.updateFoto(foto.id, foto);
      if (res.success) {
        const okObj = { tipo: 'exito', texto: `Cambios guardados para "${foto.titulo}".` };
        setMensaje(okObj);
        setFotoFeedback(okObj);
        setCambiosPendientes(false);
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        if (res.status === 401) handleLogout();
        const errObj = { tipo: 'error', texto: res.message || 'Error al guardar cambios.' };
        setMensaje(errObj);
        setFotoFeedback(errObj);
      }
    } catch (err) {
      const errObj = { tipo: 'error', texto: 'Error de conexión al actualizar la foto.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
    }
  };

  // Guardar cambios de todas las fotos del carrusel a la vez
  const handleGuardarTodasFotos = async () => {
    setSubiendoFoto(true);
    setFotoFeedback(null);
    try {
      const resultados = await Promise.all(fotos.map(f => api.updateFoto(f.id, f)));
      const conError401 = resultados.find(r => r.status === 401);
      if (conError401) {
        handleLogout();
        const errObj = { tipo: 'error', texto: 'Tu sesión expiró. Volvé a iniciar sesión para guardar los cambios.' };
        setMensaje(errObj);
        setFotoFeedback(errObj);
        return;
      }
      const fallo = resultados.find(r => !r.success);
      if (fallo) {
        const errObj = { tipo: 'error', texto: fallo.message || 'Algunas fotos no pudieron actualizarse en el servidor.' };
        setMensaje(errObj);
        setFotoFeedback(errObj);
        return;
      }
      const okObj = { tipo: 'exito', texto: '¡Todos los cambios del carrusel fueron guardados correctamente!' };
      setMensaje(okObj);
      setFotoFeedback(okObj);
      setCambiosPendientes(false);
      await cargarDatos();
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      const errObj = { tipo: 'error', texto: 'Error de conexión al guardar los cambios del carrusel.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
    } finally {
      setSubiendoFoto(false);
    }
  };

  // Eliminar foto del carrusel
  const handleEliminarFoto = async (fotoId) => {
    if (!window.confirm('¿Eliminar esta foto del carrusel?')) return;
    setFotoFeedback(null);
    try {
      const res = await api.deleteFoto(fotoId);
      if (res.success) {
        const okObj = { tipo: 'exito', texto: 'Foto eliminada del carrusel.' };
        setMensaje(okObj);
        setFotoFeedback(okObj);
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        if (res.status === 401) handleLogout();
        const errObj = { tipo: 'error', texto: res.message || 'No se pudo eliminar la foto.' };
        setMensaje(errObj);
        setFotoFeedback(errObj);
      }
    } catch (err) {
      const errObj = { tipo: 'error', texto: 'Error de conexión al eliminar la foto.' };
      setMensaje(errObj);
      setFotoFeedback(errObj);
    }
  };

  // Registrar Pago / Seña
  const handleRegistrarPagoSubmit = async (e) => {
    e.preventDefault();
    if (!reservaPago || !montoPago) return;

    try {
      const res = await api.registrarPago(reservaPago.id, {
        monto: montoPago,
        metodo_pago: metodoPago,
        comprobante_ref: comprobanteRef,
        notas: 'Pago registrado desde el panel de administración.'
      });
      if (res.success) {
        setMensaje({ tipo: 'exito', texto: 'Pago de seña/saldo registrado con éxito.' });
        setReservaPago(null);
        setMontoPago('');
        setComprobanteRef('');
        cargarDatos();
        if (onDataUpdated) onDataUpdated();
      }
    } catch (err) {
      setMensaje({ tipo: 'error', texto: 'Error al registrar pago.' });
    }
  };

  // Validar localmente conflicto con reservas activas o bloqueos previos
  const obtenerConflictoBloqueo = (fechaStr, turnoVal, excludeBloqueoId = null) => {
    if (!fechaStr) return null;
    const fechaNorm = String(fechaStr).slice(0, 10);
    const turnoIdNum = turnoVal !== '' && turnoVal !== null ? parseInt(turnoVal, 10) : null;
    const turnoObj = turnoIdNum !== null ? turnos.find(t => t.id === turnoIdNum) : null;
    const esDiaCompleto = turnoIdNum === null || String(turnoObj?.nombre || '').toLowerCase().includes('completa');

    const reservasFuente = reservasCalendario.length > 0 ? reservasCalendario : reservas;
    const reservasFecha = reservasFuente.filter(
      r =>
        String(r.fecha_evento).slice(0, 10) === fechaNorm &&
        ['PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA'].includes(String(r.estado || '').trim().toUpperCase())
    );

    const reservaConflicto = reservasFecha.find(r => {
      if (esDiaCompleto) return true;
      const esResCompleta = String(r.turno_nombre || '').toLowerCase().includes('completa');
      return Number(r.turno_id) === turnoIdNum || esResCompleta;
    });

    if (reservaConflicto) {
      return {
        tipo: 'reserva',
        mensaje: `No se puede bloquear la fecha ${fechaNorm}: ya tiene una reserva previa (${reservaConflicto.codigo_reserva} - ${reservaConflicto.turno_nombre || 'Turno reservado'}, estado ${reservaConflicto.estado}).`
      };
    }

    const bloqueoDup = bloqueos.find(b => {
      if (excludeBloqueoId !== null && Number(b.id) === Number(excludeBloqueoId)) return false;
      if (String(b.fecha).slice(0, 10) !== fechaNorm) return false;
      if (turnoIdNum === null) return true;
      return b.turno_id === null || Number(b.turno_id) === turnoIdNum;
    });

    if (bloqueoDup) {
      return {
        tipo: 'bloqueo',
        mensaje: `La fecha ${fechaNorm} ${turnoIdNum === null ? '(o alguno de sus turnos)' : 'para ese turno'} ya posee un bloqueo vigente.`
      };
    }

    return null;
  };

  // Crear Bloqueo de calendario (sin montos, motivo opcional, estado Bloqueado)
  const handleCrearBloqueo = async (e) => {
    e.preventDefault();
    if (!nuevoBloqueoFecha) return;
    setMensaje(null);
    setBloqueoFeedback(null);

    const conflicto = obtenerConflictoBloqueo(nuevoBloqueoFecha, nuevoBloqueoTurno);
    if (conflicto) {
      const errObj = { tipo: 'error', texto: conflicto.mensaje };
      setMensaje(errObj);
      setBloqueoFeedback(errObj);
      return;
    }

    try {
      const res = await api.crearBloqueo({
        fecha: nuevoBloqueoFecha,
        turno_id: nuevoBloqueoTurno ? parseInt(nuevoBloqueoTurno, 10) : null,
        motivo: nuevoBloqueoMotivo.trim() || 'Bloqueo administrativo'
      });
      if (res.success) {
        const okObj = { tipo: 'exito', texto: 'Fecha bloqueada correctamente con estado Bloqueado.' };
        setMensaje(okObj);
        setBloqueoFeedback(okObj);
        setNuevoBloqueoFecha('');
        setNuevoBloqueoTurno('');
        setNuevoBloqueoMotivo('');
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        const errObj = {
          tipo: 'error',
          texto: res.message || 'No se pudo registrar el bloqueo porque ya existe una reserva o bloqueo previo.'
        };
        setMensaje(errObj);
        setBloqueoFeedback(errObj);
      }
    } catch (err) {
      const errObj = { tipo: 'error', texto: 'Error de conexión al registrar bloqueo.' };
      setMensaje(errObj);
      setBloqueoFeedback(errObj);
    }
  };

  // Abrir modal para modificar un bloqueo existente
  const handleAbrirEditarBloqueo = (b) => {
    setEditBloqueoFeedback(null);
    setBloqueoEditando({
      id: b.id,
      fecha: String(b.fecha).slice(0, 10),
      turno_id: b.turno_id ? String(b.turno_id) : '',
      motivo: b.motivo || ''
    });
  };

  // Guardar modificación de bloqueo existente
  const handleGuardarEdicionBloqueo = async (e) => {
    e.preventDefault();
    if (!bloqueoEditando || !bloqueoEditando.fecha) return;
    setEditBloqueoFeedback(null);

    const conflicto = obtenerConflictoBloqueo(
      bloqueoEditando.fecha,
      bloqueoEditando.turno_id,
      bloqueoEditando.id
    );
    if (conflicto) {
      setEditBloqueoFeedback({ tipo: 'error', texto: conflicto.mensaje });
      return;
    }

    try {
      const res = await api.actualizarBloqueo(bloqueoEditando.id, {
        fecha: bloqueoEditando.fecha,
        turno_id: bloqueoEditando.turno_id ? parseInt(bloqueoEditando.turno_id, 10) : null,
        motivo: bloqueoEditando.motivo.trim() || 'Bloqueo administrativo'
      });
      if (res.success) {
        const okObj = { tipo: 'exito', texto: 'Bloqueo actualizado correctamente en el calendario.' };
        setMensaje(okObj);
        setBloqueoFeedback(okObj);
        setBloqueoEditando(null);
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        setEditBloqueoFeedback({
          tipo: 'error',
          texto: res.message || 'No se pudo modificar el bloqueo.'
        });
      }
    } catch (err) {
      setEditBloqueoFeedback({ tipo: 'error', texto: 'Error de conexión al modificar el bloqueo.' });
    }
  };

  // Cancelar / Liberar Bloqueo
  const handleEliminarBloqueo = async (bloqueo) => {
    const fechaLabel = String(bloqueo?.fecha || '').slice(0, 10);
    if (!window.confirm(`¿Cancelar y liberar el bloqueo del ${fechaLabel || 'día seleccionado'}? La fecha volverá a figurar disponible en el calendario público.`)) {
      return;
    }
    setBloqueoFeedback(null);
    try {
      const res = await api.eliminarBloqueo(bloqueo.id);
      if (res.success) {
        const okObj = { tipo: 'exito', texto: 'Bloqueo cancelado y fecha liberada en el calendario público.' };
        setMensaje(okObj);
        setBloqueoFeedback(okObj);
        await cargarDatos();
        if (onDataUpdated) onDataUpdated();
      } else {
        const errObj = { tipo: 'error', texto: res.message || 'No se pudo liberar el bloqueo.' };
        setMensaje(errObj);
        setBloqueoFeedback(errObj);
      }
    } catch (err) {
      const errObj = { tipo: 'error', texto: 'Error al liberar el bloqueo.' };
      setMensaje(errObj);
      setBloqueoFeedback(errObj);
    }
  };

  const autenticado = Boolean(token && sesionVerificada && !verificandoSesion);

  return (
    <div
      className={
        isPage
          ? 'min-h-screen bg-[#F8FAFC] flex items-start justify-center p-3 sm:p-6'
          : 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-sm overflow-y-auto'
      }
    >
      <div
        className={`bg-white rounded-3xl max-w-5xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200/80 relative flex flex-col ${
          isPage ? 'my-2 sm:my-4 min-h-[85vh]' : 'my-6 max-h-[92vh]'
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-600">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                Panel de Administración • RomaEventos
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                {autenticado && user ? `Sesión iniciada como: ${user.nombre}` : 'Acceso restringido para administración'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (autenticado && cambiosPendientes ? setConfirmacionSalida('cerrar_panel') : onClose())}
              className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al sitio público</span>
            </button>
            {autenticado && (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Sesión Admin Activa
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmacionSalida('cerrar_sesion')}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50/50 text-xs font-bold text-rose-700 hover:bg-rose-100 flex items-center gap-1.5 transition-all"
                  title="Cerrar sesión de administrador"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Cerrar Sesión</span>
                </button>
              </>
            )}
            {!isPage && (
              <button
                type="button"
                onClick={() => (autenticado ? setConfirmacionSalida('cerrar_panel') : onClose())}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                title="Cerrar ventana del Panel de Administración"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto py-5 pr-1">
          {verificandoSesion ? (
            <div className="max-w-md mx-auto py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto animate-pulse">
                <Lock className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-700">Verificando credenciales de administrador...</p>
              <p className="text-xs text-slate-500">Comprobando validez de la sesión con el servidor.</p>
            </div>
          ) : !autenticado ? (
            /* Pantalla de Login */
            <div className="max-w-md mx-auto py-8">
              <div className="text-center mb-6">
                <div className="w-14 h-14 rounded-2xl bg-brand-500 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
                  <Lock className="w-7 h-7" />
                </div>
                <h4 className="text-lg font-bold text-slate-900">Iniciar Sesión de Administrador</h4>
                <p className="text-xs text-slate-500">Ingresá tus credenciales válidas para acceder al panel de gestión.</p>
              </div>

              {loginError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="admin@romaeventos.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Contraseña</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Ingresá tu contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loadingLogin}
                  className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition-all"
                >
                  {loadingLogin ? 'Verificando...' : 'Ingresar al Panel'}
                </button>
              </form>
            </div>
          ) : (
            /* Dashboard de Gestión */
            <div>
              {storageMode === 'json-file' && (
                <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Base de datos PostgreSQL no detectada en el backend (usando JSON local temporal). En Render, verificá que <code className="font-mono bg-amber-100 px-1 rounded">DATABASE_URL</code> esté configurada para evitar pérdida de datos al reiniciar.
                  </span>
                </div>
              )}

              {/* Notificaciones */}
              {mensaje && (
                <div className={`mb-4 p-3 rounded-xl flex items-center gap-2 text-xs font-semibold ${
                  mensaje.tipo === 'exito' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {mensaje.tipo === 'exito' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
                  <span>{mensaje.texto}</span>
                </div>
              )}

              {/* Tabs de Navegación */}
              <div className="flex border-b border-slate-200 mb-6 gap-2 sm:gap-4 overflow-x-auto text-xs font-bold">
                <button
                  onClick={() => setActiveTab('reservas')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'reservas' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <DollarSign className="w-4 h-4" />
                  Reservas y Pendientes
                </button>
                <button
                  onClick={() => setActiveTab('fotos')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'fotos' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <ImageIcon className="w-4 h-4" />
                  Fotos del Carrusel
                </button>
                <button
                  onClick={() => setActiveTab('turnos')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'turnos' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  Turnos y Horarios
                </button>
                <button
                  onClick={() => setActiveTab('productos')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'productos' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Package className="w-4 h-4" />
                  Adicionales y Stock
                </button>
                <button
                  onClick={() => setActiveTab('bloqueos')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'bloqueos' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  Bloqueo de Fechas
                </button>
                <button
                  onClick={() => setActiveTab('caja')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'caja' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  Manejo de Caja
                </button>
                <button
                  onClick={() => setActiveTab('reportes')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'reportes' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <FileBarChart2 className="w-4 h-4" />
                  Reportes
                </button>
                <button
                  onClick={() => setActiveTab('backup')}
                  className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    activeTab === 'backup' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Database className="w-4 h-4" />
                  Backup BD
                </button>
              </div>

              {/* TAB 1: TURNOS Y HORARIOS (Edición requerida por el usuario) */}
              {activeTab === 'turnos' && (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 mb-4 text-xs text-slate-600">
                    💡 <strong>Configuración de Turnos:</strong> Podés modificar el horario de inicio y fin, el nombre, el precio base y activar/desactivar cada turno. Los cambios se reflejarán instantáneamente en el cotizador y en el calendario.
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {turnos.map((turno) => (
                      <div key={turno.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                        <div className="flex justify-between items-center">
                          <input
                            type="text"
                            value={turno.nombre}
                            onChange={(e) => {
                              const nuevo = [...turnos];
                              const idx = nuevo.findIndex(t => t.id === turno.id);
                              nuevo[idx].nombre = e.target.value;
                              setTurnos(nuevo);
                            }}
                            className="font-bold text-sm text-slate-900 border-b border-transparent hover:border-slate-300 focus:border-brand-500 focus:outline-none"
                          />
                          <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={turno.activo}
                              onChange={(e) => {
                                const nuevo = [...turnos];
                                const idx = nuevo.findIndex(t => t.id === turno.id);
                                nuevo[idx].activo = e.target.checked;
                                setTurnos(nuevo);
                              }}
                              className="rounded text-brand-600 focus:ring-brand-500"
                            />
                            <span>Activo</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-slate-500 block mb-0.5 font-medium">Hora Inicio</label>
                            <input
                              type="time"
                              value={turno.hora_inicio?.slice(0, 5)}
                              onChange={(e) => {
                                const nuevo = [...turnos];
                                const idx = nuevo.findIndex(t => t.id === turno.id);
                                nuevo[idx].hora_inicio = e.target.value + ':00';
                                setTurnos(nuevo);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-slate-500 block mb-0.5 font-medium">Hora Fin</label>
                            <input
                              type="time"
                              value={turno.hora_fin?.slice(0, 5)}
                              onChange={(e) => {
                                const nuevo = [...turnos];
                                const idx = nuevo.findIndex(t => t.id === turno.id);
                                nuevo[idx].hora_fin = e.target.value + ':00';
                                setTurnos(nuevo);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-slate-500 block mb-0.5 text-xs font-medium">Precio Base ($)</label>
                          <input
                            type="number"
                            value={turno.precio_base}
                            onChange={(e) => {
                              const nuevo = [...turnos];
                              const idx = nuevo.findIndex(t => t.id === turno.id);
                              nuevo[idx].precio_base = e.target.value;
                              setTurnos(nuevo);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-extrabold text-brand-600"
                          />
                        </div>

                        <div>
                          <label className="text-slate-500 block mb-0.5 text-xs font-medium">Descripción</label>
                          <input
                            type="text"
                            value={turno.descripcion || ''}
                            onChange={(e) => {
                              const nuevo = [...turnos];
                              const idx = nuevo.findIndex(t => t.id === turno.id);
                              nuevo[idx].descripcion = e.target.value;
                              setTurnos(nuevo);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleGuardarTurno(turno)}
                          className="w-full py-2 bg-brand-50 hover:bg-brand-100 text-brand-600 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Guardar Cambios
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: MOBILIARIO Y STOCK */}
              {activeTab === 'productos' && (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      🪑 <strong>Gestión de Adicionales y Stock:</strong> Marcá si el adicional está habilitado, ajustá precio o stock y guardá los cambios sin salir de tu sesión de Administrador.
                    </div>
                    <button
                      type="button"
                      onClick={handleGuardarTodosProductos}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5 text-emerald-400" />
                      Guardar Todos los Adicionales
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {productos.map((prod) => (
                      <div key={prod.id} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-bold text-sm text-slate-800">{prod.nombre}</span>
                          <label className="flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={prod.activo}
                              onChange={(e) => {
                                const nuevo = [...productos];
                                const idx = nuevo.findIndex(p => p.id === prod.id);
                                nuevo[idx].activo = e.target.checked;
                                setProductos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="rounded text-brand-600"
                            />
                            <span>Habilitado</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="text-slate-500 block mb-0.5">Precio Unitario ($)</label>
                            <input
                              type="number"
                              value={prod.precio_unitario}
                              onChange={(e) => {
                                const nuevo = [...productos];
                                const idx = nuevo.findIndex(p => p.id === prod.id);
                                nuevo[idx].precio_unitario = e.target.value;
                                setProductos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-brand-600"
                            />
                          </div>
                          <div>
                            <label className="text-slate-500 block mb-0.5">Stock Total Físico</label>
                            <input
                              type="number"
                              value={prod.stock_total}
                              onChange={(e) => {
                                const nuevo = [...productos];
                                const idx = nuevo.findIndex(p => p.id === prod.id);
                                nuevo[idx].stock_total = e.target.value;
                                setProductos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-800"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleGuardarProducto(prod)}
                          className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Actualizar Precio y Stock
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB FOTOS DEL CARRUSEL */}
              {activeTab === 'fotos' && (
                <div className="space-y-6">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div>
                        📸 <strong>Gestión de Carrusel de Fotos:</strong> Subí fotos directamente desde tu PC o celular y presioná <strong>"Guardar y Subir Foto al Carrusel"</strong>.
                      </div>
                      <div className="text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`inline-block w-2 h-2 rounded-full ${
                            storageMode === 'postgres' ? 'bg-emerald-500' : storageMode === 'json-file' ? 'bg-amber-500' : 'bg-slate-400'
                          }`} />
                          {storageMode === 'postgres' ? (
                            <span className="text-emerald-700 font-semibold">PostgreSQL conectado (guardado permanente).</span>
                          ) : storageMode === 'json-file' ? (
                            <span className="text-amber-700 font-semibold">Almacenamiento local JSON activo.</span>
                          ) : (
                            <span className="text-slate-500">Verificando conexión con el servidor...</span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`inline-block w-2 h-2 rounded-full ${
                            cloudinaryActivo ? 'bg-sky-500' : 'bg-slate-400'
                          }`} />
                          <span className={cloudinaryActivo ? 'text-sky-700 font-semibold' : 'text-slate-500'}>
                            {cloudinaryActivo ? 'Cloudinary activo (almacenamiento externo).' : 'Cloudinary pendiente de credenciales en Render.'}
                          </span>
                        </span>
                      </div>
                    </div>
                    {fotos.length > 0 && (
                      <button
                        type="button"
                        onClick={handleGuardarTodasFotos}
                        disabled={subiendoFoto}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-xs"
                      >
                        <Save className="w-3.5 h-3.5 text-emerald-400" />
                        Guardar Todos los Cambios
                      </button>
                    )}
                  </div>

                  {fotoFeedback && (
                    <div className={`p-3 rounded-xl flex items-center gap-2 text-xs font-semibold ${
                      fotoFeedback.tipo === 'exito'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}>
                      {fotoFeedback.tipo === 'exito' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                      <span>{fotoFeedback.texto}</span>
                    </div>
                  )}

                  {/* Formulario Subir / Agregar Nueva Foto */}
                  <form onSubmit={handleAgregarFoto} className="bg-white p-5 rounded-2xl border-2 border-brand-100 shadow-xs space-y-4">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                      <Upload className="w-4 h-4 text-brand-500" />
                      Subir y Guardar Nueva Foto en el Carrusel
                    </h4>

                    <div className="text-xs">
                      <label className="block font-bold text-slate-600 mb-1.5">Archivo de imagen desde tu dispositivo *</label>
                      <label className="w-full px-4 py-4 rounded-xl border-2 border-dashed border-brand-400 bg-brand-50/50 hover:bg-brand-50 text-brand-700 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <Upload className="w-4 h-4" />
                        <span>
                          {procesandoArchivo
                            ? 'Optimizando imagen...'
                            : archivoFoto
                            ? `Archivo seleccionado: ${archivoFoto.name} (clic para cambiar)`
                            : 'Elegir Foto desde mi PC o Galería'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleArchivoFoto}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-600 mb-1">Título de la Foto</label>
                        <input
                          type="text"
                          placeholder="Ej. Pileta iluminada de noche (se completa automático al elegir archivo)"
                          value={nuevaFotoTitulo}
                          onChange={(e) => setNuevaFotoTitulo(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">Orden de aparición</label>
                        <input
                          type="number"
                          min="1"
                          value={nuevaFotoOrden}
                          onChange={(e) => setNuevaFotoOrden(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="block font-bold text-slate-600 mb-1">Descripción breve (opcional)</label>
                      <input
                        type="text"
                        placeholder="Ej. Sector parquizado ideal para reuniones..."
                        value={nuevaFotoDesc}
                        onChange={(e) => setNuevaFotoDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    {previewFotoUrl && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
                        <div className="flex items-center gap-3">
                          <img src={previewFotoUrl} alt="Vista previa" className="w-24 h-16 object-cover rounded-lg border border-white shadow-xs" />
                          <div className="text-xs">
                            <span className="font-extrabold text-emerald-900 block">Vista previa lista</span>
                            <span className="text-emerald-700 text-[11px]">
                              {archivoFoto ? `${archivoFoto.name} • ` : ''}Hacé clic en el botón verde para subir y guardar.
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={limpiarArchivoSeleccionado}
                          className="text-xs font-bold text-rose-600 hover:underline self-start sm:self-center"
                        >
                          Quitar selección
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={subiendoFoto || procesandoArchivo || !archivoFoto}
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold rounded-xl text-xs sm:text-sm shadow-md inline-flex items-center gap-2 transition-all"
                      >
                        <Save className="w-4 h-4" />
                        {subiendoFoto ? 'Subiendo y guardando...' : 'Guardar y Subir Foto al Carrusel'}
                      </button>
                      {!archivoFoto && (
                        <span className="text-[11px] text-slate-400">
                          Primero elegí una foto desde tu PC o celular.
                        </span>
                      )}
                    </div>
                  </form>

                  {/* Listado de Fotos Existentes */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {fotos.map((foto) => (
                      <div key={foto.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
                        <div className="relative h-40 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                          <img
                            src={foto.imagen_url}
                            alt={foto.titulo}
                            className={`w-full h-full object-cover ${foto.activo ? '' : 'opacity-40 grayscale'}`}
                          />
                          <div className="absolute top-2 right-2 flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              foto.activo ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'
                            }`}>
                              {foto.activo ? 'Visible' : 'Oculta'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2 text-xs">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={foto.titulo}
                              onChange={(e) => {
                                const nuevo = [...fotos];
                                const idx = nuevo.findIndex(f => f.id === foto.id);
                                nuevo[idx] = { ...nuevo[idx], titulo: e.target.value };
                                setFotos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                              placeholder="Título"
                            />
                            <input
                              type="number"
                              min="1"
                              value={foto.orden || 1}
                              onChange={(e) => {
                                const nuevo = [...fotos];
                                const idx = nuevo.findIndex(f => f.id === foto.id);
                                nuevo[idx] = { ...nuevo[idx], orden: parseInt(e.target.value, 10) || 1 };
                                setFotos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 font-bold text-center"
                              title="Orden"
                            />
                          </div>
                          <input
                            type="text"
                            value={foto.descripcion || ''}
                            onChange={(e) => {
                              const nuevo = [...fotos];
                              const idx = nuevo.findIndex(f => f.id === foto.id);
                              nuevo[idx] = { ...nuevo[idx], descripcion: e.target.value };
                              setFotos(nuevo);
                              setCambiosPendientes(true);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600"
                            placeholder="Descripción de la foto"
                          />
                          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              checked={foto.activo}
                              onChange={(e) => {
                                const nuevo = [...fotos];
                                const idx = nuevo.findIndex(f => f.id === foto.id);
                                nuevo[idx] = { ...nuevo[idx], activo: e.target.checked };
                                setFotos(nuevo);
                                setCambiosPendientes(true);
                              }}
                              className="rounded text-brand-600"
                            />
                            <span>Mostrar en el carrusel público</span>
                          </label>
                        </div>

                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleGuardarFoto(foto)}
                            className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Guardar Cambios
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminarFoto(foto.id)}
                            className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-lg text-xs flex items-center justify-center"
                            title="Eliminar foto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: RESERVAS Y PAGOS */}
              {activeTab === 'reservas' && (
                <div className="space-y-4">
                  {/* Barra rápida de Filtros (destacando Pendientes) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setFiltroEstado('')}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                          filtroEstado === '' ? 'bg-slate-900 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Todas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiltroEstado('PENDIENTE')}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                          filtroEstado === 'PENDIENTE' ? 'bg-amber-500 text-white shadow-xs' : 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <span>⏳ Ver Pendientes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiltroEstado('OCUPADO')}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                          filtroEstado === 'OCUPADO' ? 'bg-rose-600 text-white shadow-xs' : 'bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100'
                        }`}
                      >
                        🔒 Ocupadas (Confirmadas)
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiltroEstado('BLOQUEADO')}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                          filtroEstado === 'BLOQUEADO' ? 'bg-[#173B5E] text-white shadow-xs' : 'bg-slate-200/70 border border-slate-300 text-[#173B5E] hover:bg-slate-200'
                        }`}
                      >
                        🛡️ Bloqueados (Admin)
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">Estado:</span>
                      <select
                        value={filtroEstado}
                        onChange={(e) => setFiltroEstado(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                      >
                        <option value="">Todas (Reservas y Bloqueados)</option>
                        <option value="PENDIENTE">Pendientes (Sin Seña)</option>
                        <option value="OCUPADO">Ocupadas (Confirmadas)</option>
                        <option value="RESERVADO">Reservadas (Seña Recibida)</option>
                        <option value="BLOQUEADO">Bloqueado (Sin monto)</option>
                        <option value="FINALIZADA">Realizadas (Finalizadas)</option>
                        <option value="RECHAZADA">Rechazadas</option>
                        <option value="CANCELADA">Canceladas</option>
                      </select>
                    </div>
                  </div>

                  {/* Tabla de Reservas y Fechas Bloqueadas */}
                  <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="p-3">Código / Tipo</th>
                          <th className="p-3">Cliente o Motivo</th>
                          <th className="p-3">Fecha y Turno</th>
                          <th className="p-3">Monto Total</th>
                          <th className="p-3">Seña Efectivo</th>
                          <th className="p-3">Estado</th>
                          <th className="p-3 text-right">Acciones de Gestión</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {(() => {
                          const mostrarBloqueos = filtroEstado === '' || filtroEstado === 'BLOQUEADO';
                          const bloqueosVisibles = mostrarBloqueos ? bloqueos : [];
                          const reservasVisibles = filtroEstado === 'BLOQUEADO' ? [] : reservas;

                          if (reservasVisibles.length === 0 && bloqueosVisibles.length === 0) {
                            return (
                              <tr>
                                <td colSpan="7" className="p-6 text-center text-slate-400">
                                  No hay registros con ese criterio.
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <>
                              {bloqueosVisibles.map(b => (
                                <tr key={`bloq-${b.id}`} className="bg-slate-50/70 hover:bg-slate-100/70 transition-colors">
                                  <td className="p-3 font-mono font-bold text-[#173B5E]">
                                    BLOQ-{b.id}
                                    <div className="text-[10px] font-sans font-semibold text-slate-500">Bloqueo interno</div>
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-slate-800">{b.motivo || 'Bloqueo administrativo'}</div>
                                    <div className="text-[11px] text-slate-500">Sin cliente • Sin operación comercial</div>
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-slate-800">{String(b.fecha).slice(0, 10)}</div>
                                    <div className="text-[11px] text-slate-500">{b.turno_nombre || 'Día completo (todos los turnos)'}</div>
                                  </td>
                                  <td className="p-3 text-slate-400 font-semibold" title="Los bloqueos administrativos no generan tarifa">—</td>
                                  <td className="p-3 text-slate-400 font-semibold" title="Sin seña ni pago">—</td>
                                  <td className="p-3">
                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black inline-block bg-slate-200 text-[#173B5E] border border-slate-300">
                                      Bloqueado
                                    </span>
                                  </td>
                                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => handleAbrirEditarBloqueo(b)}
                                      className="px-2.5 py-1 bg-white border border-slate-300 hover:border-[#173B5E] text-[#173B5E] font-bold rounded text-[11px] inline-flex items-center gap-1 transition-all"
                                      title="Modificar fecha, turno o motivo del bloqueo"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      Modificar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleEliminarBloqueo(b)}
                                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded text-[11px] inline-flex items-center gap-1 transition-all"
                                      title="Cancelar y liberar esta fecha en el calendario público"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Cancelar / Liberar
                                    </button>
                                  </td>
                                </tr>
                              ))}
                              {reservasVisibles.map(r => {
                                const esOcupado = r.estado === 'OCUPADO';
                                const esReservado = r.estado === 'RESERVADO' || r.estado === 'CONFIRMADA';
                                const esPendiente = r.estado === 'PENDIENTE' || r.estado === 'PENDIENTE_SENA';

                                return (
                                  <tr key={`res-${r.id}`} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-3 font-mono font-bold text-brand-600">
                                      {r.codigo_reserva}
                                    </td>
                                    <td className="p-3">
                                      <div className="font-bold text-slate-900">{r.cliente_nombre}</div>
                                      <div className="text-[11px] text-slate-400">{r.tipo_evento} ({r.cantidad_personas} pers.)</div>
                                      <div className="text-[10px] text-slate-500">{r.cliente_telefono}</div>
                                    </td>
                                    <td className="p-3">
                                      <div className="font-bold text-slate-800">{r.fecha_evento?.slice(0, 10)}</div>
                                      <div className="text-[11px] text-slate-500">{r.turno_nombre}</div>
                                    </td>
                                    <td className="p-3 font-bold text-slate-900">
                                      ${parseFloat(r.total_general).toLocaleString('es-AR')}
                                    </td>
                                    <td className="p-3 font-semibold text-emerald-600">
                                      ${parseFloat(r.monto_sena || 0).toLocaleString('es-AR')}
                                    </td>
                                    <td className="p-3">
                                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black inline-block ${
                                        esOcupado
                                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                          : esReservado
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                          : esPendiente
                                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}>
                                        {esOcupado
                                          ? 'OCUPADO (Confirmado)'
                                          : esReservado
                                          ? 'RESERVADO'
                                          : esPendiente
                                          ? 'PENDIENTE'
                                          : r.estado}
                                      </span>
                                    </td>
                                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                      {esPendiente && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => handleMarcarComoOcupado(r)}
                                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded text-[11px] shadow-xs inline-flex items-center gap-1 transition-all"
                                            title="Cambiar estado a OCUPADO y bloquear la fecha en el calendario"
                                          >
                                            <Lock className="w-3 h-3" />
                                            Pasar a OCUPADO
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleMarcarComoReservado(r)}
                                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded text-[11px] shadow-xs inline-flex items-center gap-1 transition-all"
                                            title="Confirmar que se recibió la seña en efectivo y marcar como RESERVADO"
                                          >
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            Cobrar Seña
                                          </button>
                                        </>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setReservaPago(r)}
                                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded text-[11px]"
                                        title="Registrar pago (también se suma en Caja)"
                                      >
                                        + Pago
                                      </button>
                                      {(esOcupado || esReservado) && (
                                        <button
                                          type="button"
                                          onClick={() => handleCambiarEstado(r.id, 'FINALIZADA')}
                                          className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold rounded text-[11px]"
                                          title="Marcar evento como realizado"
                                        >
                                          Realizado
                                        </button>
                                      )}
                                      {r.estado !== 'CANCELADA' && r.estado !== 'RECHAZADA' && r.estado !== 'FINALIZADA' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReservaRechazo(r);
                                            setMotivoRechazo('');
                                          }}
                                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded text-[11px]"
                                        >
                                          Rechazar
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: BLOQUEOS DE CALENDARIO */}
              {activeTab === 'bloqueos' && (() => {
                const conflictoActual = obtenerConflictoBloqueo(nuevoBloqueoFecha, nuevoBloqueoTurno);
                const reservasOrdenadas = [...reservasCalendario].sort((a, b) =>
                  String(a.fecha_evento).localeCompare(String(b.fecha_evento))
                );

                return (
                <div className="space-y-6">
                  {/* Formulario nuevo bloqueo (sin montos ni pagos) */}
                  <form onSubmit={handleCrearBloqueo} className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h4 className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-brand-500" />
                        Bloquear Fecha o Turno (Uso Interno / Mantenimiento)
                      </h4>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-[#173B5E] text-[10px] font-bold">
                        Estado: Bloqueado • Sin cobros ni montos
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Fecha *</label>
                        <input
                          type="date"
                          required
                          value={nuevoBloqueoFecha}
                          onChange={(e) => {
                            setNuevoBloqueoFecha(e.target.value);
                            setBloqueoFeedback(null);
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Turno</label>
                        <select
                          value={nuevoBloqueoTurno}
                          onChange={(e) => {
                            setNuevoBloqueoTurno(e.target.value);
                            setBloqueoFeedback(null);
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="">Todo el día (todos los turnos)</option>
                          {turnos.map(t => (
                            <option key={t.id} value={t.id}>{t.nombre}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Motivo breve (opcional)</label>
                        <input
                          type="text"
                          placeholder="Ej. Mantenimiento de pileta, Uso familiar..."
                          value={nuevoBloqueoMotivo}
                          onChange={(e) => setNuevoBloqueoMotivo(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                      </div>
                    </div>

                    {conflictoActual && (
                      <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{conflictoActual.mensaje}</span>
                      </div>
                    )}

                    {bloqueoFeedback && !conflictoActual && (
                      <div className={`mb-3 p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                        bloqueoFeedback.tipo === 'exito'
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border border-rose-200 text-rose-800'
                      }`}>
                        {bloqueoFeedback.tipo === 'exito'
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
                        <span>{bloqueoFeedback.texto}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={Boolean(conflictoActual)}
                      className="px-4 py-2 bg-[#173B5E] hover:bg-[#122f4b] disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs transition-all"
                    >
                      Bloquear Fecha
                    </button>
                  </form>

                  {/* Lista de bloqueos manuales activos */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Fechas Bloqueadas Administrativamente ({bloqueos.length})
                    </h4>
                    {bloqueos.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No hay fechas bloqueadas manualmente.</p>
                    ) : (
                      bloqueos.map(b => (
                        <div key={b.id} className="p-3 bg-white rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-200 text-[#173B5E] border border-slate-300">
                              Bloqueado
                            </span>
                            <span className="font-bold text-slate-900">{String(b.fecha).slice(0, 10)}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-600">
                              {b.turno_nombre || 'Día Completo'}
                            </span>
                            <span className="text-slate-600">{b.motivo || 'Bloqueo administrativo'}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAbrirEditarBloqueo(b)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-[#173B5E] text-[#173B5E] font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                              title="Modificar fecha, turno o motivo"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Modificar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarBloqueo(b)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                              title="Cancelar y liberar fecha"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Cancelar / Liberar
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Lista informativa de fechas ya ocupadas o pendientes por reservas */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                      Fechas con Reservas Activas (No bloqueables manualmente: {reservasOrdenadas.length})
                    </h4>
                    {reservasOrdenadas.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No hay reservas activas actualmente.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {reservasOrdenadas.map(r => (
                          <div key={r.id} className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/80 flex items-center justify-between text-xs">
                            <div>
                              <span className="font-bold text-slate-900 mr-2">{String(r.fecha_evento).slice(0, 10)}</span>
                              <span className="font-semibold text-slate-700 mr-2">{r.turno_nombre || 'Turno'}</span>
                              <span className="font-mono text-[11px] text-slate-500">{r.codigo_reserva}</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              r.estado === 'OCUPADO'
                                ? 'bg-rose-100 text-rose-800'
                                : ['RESERVADO', 'CONFIRMADA'].includes(r.estado)
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {r.estado}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}

              {/* TAB 5: MANEJO DE CAJA */}
              {activeTab === 'caja' && (
                <AdminCajaTab
                  onMensaje={setMensaje}
                  storageMode={storageMode}
                  onUnauthorized={handleLogout}
                />
              )}

              {/* TAB 6: REPORTES Y SEGUIMIENTO DE EVENTOS */}
              {activeTab === 'reportes' && (
                <AdminReportesTab onMensaje={setMensaje} />
              )}

              {/* TAB 7: BACKUP Y RESTAURACIÓN DE BD */}
              {activeTab === 'backup' && (
                <AdminBackupTab
                  onMensaje={setMensaje}
                  onRestaurado={() => {
                    cargarDatos();
                    if (onDataUpdated) onDataUpdated();
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* Modal Emergente para Modificar Bloqueo Administrativo (sin montos) */}
        {bloqueoEditando && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-base font-extrabold text-slate-900">
                  Modificar Fecha Bloqueada
                </h4>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-200 text-[#173B5E]">
                  Bloqueado
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Editá la fecha, turno o motivo del bloqueo interno BLOQ-{bloqueoEditando.id}.
              </p>

              <form onSubmit={handleGuardarEdicionBloqueo} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={bloqueoEditando.fecha}
                    onChange={(e) => {
                      setBloqueoEditando(prev => ({ ...prev, fecha: e.target.value }));
                      setEditBloqueoFeedback(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Turno</label>
                  <select
                    value={bloqueoEditando.turno_id}
                    onChange={(e) => {
                      setBloqueoEditando(prev => ({ ...prev, turno_id: e.target.value }));
                      setEditBloqueoFeedback(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="">Todo el día (todos los turnos)</option>
                    {turnos.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Motivo breve (opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej. Mantenimiento de pileta, Uso familiar..."
                    value={bloqueoEditando.motivo}
                    onChange={(e) => setBloqueoEditando(prev => ({ ...prev, motivo: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                {editBloqueoFeedback && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{editBloqueoFeedback.texto}</span>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#173B5E] hover:bg-[#122f4b] text-white font-bold"
                  >
                    Guardar Cambios
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBloqueoEditando(null);
                      setEditBloqueoFeedback(null);
                    }}
                    className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Emergente para Indicar Motivo de Rechazo / Cancelación */}
        {reservaRechazo && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <h4 className="text-base font-extrabold text-slate-900 mb-1">
                Rechazar / Cancelar Reserva
              </h4>
              <p className="text-xs text-slate-500 mb-3">
                Reserva: <strong className="text-rose-600">{reservaRechazo.codigo_reserva}</strong> ({reservaRechazo.cliente_nombre})
              </p>

              <form onSubmit={handleConfirmarRechazoSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Motivo rápido:</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'No abonó la seña antes de la fecha límite',
                      'Cliente canceló con menos de 3 días',
                      'Datos inconsistentes o contacto inválido',
                      'Fecha no disponible por fuerza mayor'
                    ].map((txt) => (
                      <button
                        key={txt}
                        type="button"
                        onClick={() => setMotivoRechazo(txt)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-semibold text-[11px] transition-colors text-left"
                      >
                        {txt}
                      </button>
                    ))}
                  </div>

                  <label className="block font-bold text-slate-700 mb-1">Motivo detallado (obligatorio para Reportes) *</label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Escribí el motivo del rechazo o cancelación..."
                    value={motivoRechazo}
                    onChange={(e) => setMotivoRechazo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                  >
                    Confirmar Rechazo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReservaRechazo(null);
                      setMotivoRechazo('');
                    }}
                    className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Volver
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Emergente para Registrar Pago de Seña */}
        {reservaPago && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
              <h4 className="text-base font-extrabold text-slate-900 mb-1">
                Registrar Pago / Seña
              </h4>
              <p className="text-xs text-slate-500 mb-4">
                Reserva: <strong className="text-brand-600">{reservaPago.codigo_reserva}</strong> - {reservaPago.cliente_nombre}
              </p>

              <form onSubmit={handleRegistrarPagoSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Monto Abonado ($) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="Ej. 25000"
                    value={montoPago}
                    onChange={(e) => setMontoPago(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-emerald-600 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Método de Pago *</label>
                  <select
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="EFECTIVO">Efectivo en Mano (Dueño)</option>
                    <option value="TRANSFERENCIA">Transferencia Bancaria</option>
                    <option value="MERCADO_PAGO">Mercado Pago</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Comprobante / Referencia (opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej. TRANSF-091823"
                    value={comprobanteRef}
                    onChange={(e) => setComprobanteRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="flex gap-2 pt-3">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    Confirmar Pago
                  </button>
                  <button
                    type="button"
                    onClick={() => setReservaPago(null)}
                    className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Confirmación al Cerrar Ventana (X) o Cerrar Sesión */}
        {confirmacionSalida && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-xl shrink-0 ${
                  confirmacionSalida === 'cerrar_sesion' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
                }`}>
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    {confirmacionSalida === 'cerrar_sesion'
                      ? '¿Cerrar la Sesión de Administrador?'
                      : '¿Cerrar la ventana del Panel de Admin?'}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {confirmacionSalida === 'cerrar_sesion'
                      ? 'Si cerrás sesión, se cerrará tu cuenta de administrador y vas a tener que volver a ingresar email y contraseña para entrar.'
                      : 'Vas a cerrar el Panel de Administración para volver al sitio público. Tu sesión de Administrador seguirá iniciada.'}
                  </p>
                </div>
              </div>

              {cambiosPendientes && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                  ⚠️ Tenés modificaciones sin guardar. Si salís sin presionar "Guardar", esos cambios se perderán.
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setConfirmacionSalida(null)}
                  className="w-full py-2.5 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-extrabold shadow-xs transition-all"
                >
                  Seguir como Admin en el Panel
                </button>

                {confirmacionSalida === 'cerrar_panel' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmacionSalida(null);
                        onClose();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-all"
                    >
                      Sí, cerrar ventana y volver al sitio (mantener sesión)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleLogout();
                        onClose();
                      }}
                      className="w-full py-2 px-4 rounded-xl text-rose-600 hover:bg-rose-50 font-bold transition-all"
                    >
                      Cerrar Sesión de Admin y Salir
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-all"
                  >
                    Sí, cerrar sesión de Administrador
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
