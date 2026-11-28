// Consultamos el historial y conservamos sus eventos y revisiones.
const HISTORIAL_CODIGOS_ERROR_RPC = [
  'SESION_INVALIDA',
  'NO_AUTORIZADO',
  'CAMPO_NO_PERMITIDO',
  'CONFIG_INCOMPLETA',
  'ENTIDAD_NO_ENCONTRADA',
  'TIPO_NO_IMPLEMENTADO',
  'VALOR_INVALIDO',
  'VALOR_NO_PERMITIDO',
  // doble anulación detectada por la RPC public.mantencion_anular_historial (UNIQUE historial_id + locks).
  'REGISTRO_YA_ANULADO'
];

// Extrae el token de error de la RPC desde el objeto de error de PostgREST (message / details / hint). Devuelve null si no hay.
function historialExtraerCodigoErrorRPC(err) {
  if (!err || typeof err !== 'object') return null;
  if (err.codigo) return err.codigo; 

  const texto = [err.message, err.details, err.hint]
    .filter(v => typeof v === 'string' && v !== '')
    .join(' ');

  if (!texto) return null;

  for (let i = 0; i < HISTORIAL_CODIGOS_ERROR_RPC.length; i++) {
    const token = HISTORIAL_CODIGOS_ERROR_RPC[i];
    // Coincidencia como palabra completa, con o sin ": " posterior.
    if (new RegExp('\\b' + token + '\\b').test(texto)) return token;
  }
  return null;
}

// 38I.3: compartir solo verificaciones simultáneas del MISMO lote en memoria. No conservar resultados, permisos ni tokens. Auth separa incluso sesiones del mismo usuario.
const historialEtiquetasEnCurso = (() => {
  let pendientes=new WeakMap();
  window.supabaseClient?.auth?.onAuthStateChange?.(()=>{pendientes=new WeakMap();});
  const normalizar=v=>Array.isArray(v)?v.map(normalizar).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalizar(v[k])])):v;
  const firma=()=>JSON.stringify([state.currentUser?.id,state.currentUser?.role,
    state.currentUser?.esAdminPermanente,state.currentUser?.esAdminTemporal,state.currentUser?.adminTemporalHasta,
    state.currentUser?.trabajador_id,normalizar(state.currentUser?.permissions??null),
    typeof sesionNoVerificable==='undefined'?false:sesionNoVerificable,
    typeof sesionEnReconexion==='undefined'?false:sesionEnReconexion,
    typeof esAdminOperativoActual==='function'?esAdminOperativoActual():null]);
  return async filas=>{
    if(!filas.length||!window.UsuariosService?.anotarNombresHistoricos)return filas;
    const perfil=state.currentUser, contexto=firma(), mapa=pendientes;
    const anterior=mapa.get(filas);
    if(anterior&&anterior.perfil===perfil&&anterior.contexto===contexto)return anterior.promesa;
    const entrada={perfil,contexto};
    entrada.promesa=Promise.resolve().then(()=>{if(firma()!==contexto)throw Error('La sesión o los permisos cambiaron durante la consulta.');return window.UsuariosService.anotarNombresHistoricos('HISTORIAL',filas);})
      .then(resultado=>{if(firma()!==contexto)throw Error('La sesión o los permisos cambiaron durante la consulta.');return resultado;});
    mapa.set(filas,entrada);
    const limpiar=()=>{if(mapa.get(filas)===entrada)mapa.delete(filas);};
    entrada.promesa.then(limpiar,limpiar);
    return entrada.promesa;
  };
})();

window.HistorialService = {
  // Caché por clave: tipoEntidad + '|' + entidadId + '|' + (campo || '')
  _revisionesCache: {},

  // Clave estable de caché (misma fórmula en getRevisiones y en la invalidación tras una revisión).
  _claveRevisiones(tipoEntidad, entidadId, campo) {
    return String(tipoEntidad) + '|' + String(entidadId) + '|' + (campo === null || campo === undefined ? '' : String(campo));
  },

  // Leemos el historial y sus anulaciones por lote, conservando registros originales y valores nulos. Si falla la lectura de anulaciones propagamos el error y no cacheamos un historial que podría mostrar registros anulados como vigentes.
  async getRevisiones(tipoEntidad, entidadId, campo = null, force = false) {
    if (!tipoEntidad || typeof tipoEntidad !== 'string') {
      throw new Error('HistorialService.getRevisiones: falta el tipoEntidad.');
    }
    if (!entidadId) {
      throw new Error('HistorialService.getRevisiones: falta el entidadId.');
    }

    const clave = this._claveRevisiones(tipoEntidad, entidadId, campo);
    if (!force && this._revisionesCache[clave]) {
      return historialEtiquetasEnCurso(this._revisionesCache[clave]);
    }

    try {
      let consulta = window.supabaseClient
        .from('mantencion_historial')
        .select('id, tipo_entidad, entidad_id, campo, accion, valor_anterior, valor_nuevo, observacion, revisado_por, autor_nombre_snapshot, created_at')
        .eq('tipo_entidad', tipoEntidad)
        .eq('entidad_id', entidadId);

      if (campo !== null && campo !== undefined && campo !== '') {
        consulta = consulta.eq('campo', campo);
      }

      const { data, error } = await consulta
        .order('created_at', { ascending: false });

      if (error) throw error;

      const revisiones = data || [];

      // Sin registros: nada que anotar, se devuelve [] normalmente (sin consulta extra a anulaciones).
      if (revisiones.length === 0) {
        this._revisionesCache[clave] = revisiones;
        return revisiones;
      }

      // SEGUNDA CONSULTA POR LOTE (una sola) a anulaciones.
      const ids = revisiones.map(r => r.id);
      const { data: anulaciones, error: errorAnulaciones } = await window.supabaseClient
        .from('mantencion_historial_anulaciones')
        .select('historial_id, motivo, anulado_por, autor_nombre_snapshot, created_at')
        .in('historial_id', ids);

      // FAIL CLOSED: lectura de anulaciones fallida ⇒ propagar.
      if (errorAnulaciones) {
        console.error('Error leyendo mantencion_historial_anulaciones en HistorialService.getRevisiones:', errorAnulaciones);
        throw errorAnulaciones;
      }

      const porHistorialId = new Map();
      (anulaciones || []).forEach(a => {
        porHistorialId.set(a.historial_id, {
          historial_id: a.historial_id,
          motivo: a.motivo,
          anulado_por: a.anulado_por,
          autor_nombre_snapshot: a.autor_nombre_snapshot,
          created_at: a.created_at
        });
      });

      // MERGE: conserva TODOS los campos originales y agrega `anulacion`.
      const enriquecidas = revisiones.map(r => Object.assign({}, r, {
        anulacion: porHistorialId.has(r.id) ? porHistorialId.get(r.id) : null
      }));

      this._revisionesCache[clave] = enriquecidas;
      return await historialEtiquetasEnCurso(enriquecidas);
    } catch (e) {
      console.error('Error completo Supabase en HistorialService.getRevisiones:', e);
      throw e;
    }
  },

  // Revisamos el estado mediante la RPC; el servidor valida el dominio y los permisos, fija autor y fecha y registra el historial. El cliente no envía nombres de tablas ni columnas arbitrarias.
  async revisarEstado(datos = {}) {
    const tipoEntidad = typeof datos.tipoEntidad === 'string' ? datos.tipoEntidad.trim() : '';
    const entidadId = datos.entidadId || null;
    const campo = typeof datos.campo === 'string' ? datos.campo.trim() : '';

    if (!tipoEntidad) {
      throw new Error('HistorialService.revisarEstado: falta el tipoEntidad.');
    }
    if (!entidadId) {
      throw new Error('HistorialService.revisarEstado: falta el entidadId.');
    }
    if (!campo) {
      throw new Error('HistorialService.revisarEstado: falta el campo.');
    }
    // valorNuevo puede ser boolean/string/number/null según el campo configurado en backend; aquí solo se rechaza la ausencia total (undefined), que no es un valor revisable.
    if (datos.valorNuevo === undefined) {
      throw new Error('HistorialService.revisarEstado: falta el valorNuevo.');
    }

    const observacion = (datos.observacion === null || datos.observacion === undefined)
      ? null
      : String(datos.observacion).trim() || null;

    try {
      const { data, error } = await window.supabaseClient.rpc(
        'mantencion_revisar_estado',
        {
          p_tipo_entidad: tipoEntidad,
          p_entidad_id: entidadId,
          p_campo: campo,
          p_valor_nuevo: datos.valorNuevo,
          p_observacion: observacion
        }
      );

      if (error) {
        // Traduce el token backend a un campo.codigo utilizable por la vista; conserva el mensaje original para consola y UI.
        const err = new Error(error.message || 'Error al registrar la revisión.');
        err.codigo = historialExtraerCodigoErrorRPC(error);
        err.detalle = error;
        console.error('Error de RPC en HistorialService.revisarEstado:', error);
        throw err;
      }

      // 1) Invalida la caché de historial de ESTA entidad/campo (el backend acaba de registrar un evento nuevo).
      delete this._revisionesCache[this._claveRevisiones(tipoEntidad, entidadId, campo)];
      // También cualquier variante sin filtro de campo de la misma entidad.
      delete this._revisionesCache[this._claveRevisiones(tipoEntidad, entidadId, null)];

      // Invalidamos únicamente la colección indicada por el tipo de entidad revisado; el estado operativo procede de Supabase.
      if (window.MantencionesService) {
        if (tipoEntidad === 'televisor' &&
            typeof window.MantencionesService.invalidarCacheTelevisores === 'function') {
          window.MantencionesService.invalidarCacheTelevisores();
        } else if (tipoEntidad === 'control' &&
            typeof window.MantencionesService.invalidarCachePilasControles === 'function') {
          window.MantencionesService.invalidarCachePilasControles();
        }
      }

      return data;
    } catch (e) {
      if (!e || !e.codigo) {
        console.error('Error completo en HistorialService.revisarEstado:', e);
      }
      throw e;
    }
  },

  // Registramos eventos mediante mantencion_registrar_evento: el servidor valida dominio y permisos, fija autor y fecha y no modifica el estado operativo. Invalidamos el historial de la entidad, no sus colecciones operativas.
  async registrarEvento(datos = {}) {
    const tipoEntidad = typeof datos.tipoEntidad === 'string' ? datos.tipoEntidad.trim() : '';
    const entidadId = datos.entidadId || null;
    const campo = typeof datos.campo === 'string' ? datos.campo.trim() : '';

    if (!tipoEntidad) {
      throw new Error('HistorialService.registrarEvento: falta el tipoEntidad.');
    }
    if (!entidadId) {
      throw new Error('HistorialService.registrarEvento: falta el entidadId.');
    }
    if (!campo) {
      throw new Error('HistorialService.registrarEvento: falta el campo.');
    }

    const observacion = (datos.observacion === null || datos.observacion === undefined)
      ? null
      : String(datos.observacion).trim() || null;

    try {
      const { data, error } = await window.supabaseClient.rpc(
        'mantencion_registrar_evento',
        {
          p_tipo_entidad: tipoEntidad,
          p_entidad_id: entidadId,
          p_campo: campo,
          p_observacion: observacion
        }
      );

      if (error) {
        // Traduce el token backend a.codigo utilizable por la vista; conserva el mensaje original para consola y UI. Sin SQL expuesto.
        const err = new Error(error.message || 'No fue posible registrar el evento.');
        err.codigo = historialExtraerCodigoErrorRPC(error);
        err.detalle = error;
        console.error('Error de RPC en HistorialService.registrarEvento:', error);
        throw err;
      }

      // Invalida la caché de historial de ESTA entidad/campo (el backend acaba de registrar el evento nuevo) y cualquier variante sin filtro de campo de la misma entidad.
      delete this._revisionesCache[this._claveRevisiones(tipoEntidad, entidadId, campo)];
      delete this._revisionesCache[this._claveRevisiones(tipoEntidad, entidadId, null)];

      return data;
    } catch (e) {
      if (!e || !e.codigo) {
        console.error('Error completo en HistorialService.registrarEvento:', e);
      }
      throw e;
    }
  },

  // Anulamos mediante mantencion_anular_historial con identificador y motivo; el servidor autoriza y conserva el registro original. Invalidamos las revisiones y, solo para revisiones, la colección indicada por el servidor; los eventos no cambian el estado operativo.
  async anularHistorial(datos = {}) {
    const historialId = datos.historialId || null;
    const motivo = typeof datos.motivo === 'string' ? datos.motivo.trim() : '';

    if (!historialId) {
      throw new Error('HistorialService.anularHistorial: falta el historialId.');
    }
    if (!motivo) {
      const err = new Error('HistorialService.anularHistorial: el motivo es obligatorio.');
      err.codigo = 'MOTIVO_REQUERIDO';
      throw err;
    }

    try {
      const { data, error } = await window.supabaseClient.rpc(
        'mantencion_anular_historial',
        {
          p_historial_id: historialId,
          p_motivo: motivo
        }
      );

      if (error) {
        // Traduce el token backend (p. ej. REGISTRO_YA_ANULADO, NO_AUTORIZADO) a.codigo utilizable por la vista; conserva el mensaje original para consola y UI. Sin SQL expuesto.
        const err = new Error(error.message || 'No fue posible anular el registro.');
        err.codigo = historialExtraerCodigoErrorRPC(error);
        err.detalle = error;
        console.error('Error de RPC en HistorialService.anularHistorial:', error);
        throw err;
      }

      const respuesta = Array.isArray(data) ? (data[0] || null) : data;

      // A) Invalidación GLOBAL de la caché de historial: segura y simple para esta primera versión (no se infiere por historialId).
      this._revisionesCache = {};

      // Solo las revisiones invalidan la colección operativa indicada por el servidor; los eventos no cambian estado. Un tipo desconocido no revierte una anulación ya confirmada.
      if (respuesta && respuesta.accion === 'revision' && window.MantencionesService) {
        if (respuesta.tipo_entidad === 'control' &&
            typeof window.MantencionesService.invalidarCachePilasControles === 'function') {
          window.MantencionesService.invalidarCachePilasControles();
        } else if (respuesta.tipo_entidad === 'televisor' &&
            typeof window.MantencionesService.invalidarCacheTelevisores === 'function') {
          window.MantencionesService.invalidarCacheTelevisores();
        } else if (respuesta.tipo_entidad !== 'control' && respuesta.tipo_entidad !== 'televisor') {
          console.warn('HistorialService.anularHistorial: tipo_entidad sin caché operacional conocida tras la anulación:', respuesta.tipo_entidad);
        }
      }

      return respuesta;
    } catch (e) {
      if (!e || !e.codigo) {
        console.error('Error completo en HistorialService.anularHistorial:', e);
      }
      throw e;
    }
  },

  // clearCache Vacía toda la caché interna de revisiones.
  clearCache() {
    this._revisionesCache = {};
  }
};
