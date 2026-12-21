import { Injectable, computed, inject, signal } from '@angular/core';
import type { Interactions } from '@google/genai';
import { Observable, TimeoutError, catchError, defer, finalize, from, map, of, tap, timeout } from 'rxjs';
import {
  CategoriaPresupuesto,
  ClasificacionCategoria,
  EstadoPresupuesto,
  TipoCategoria,
} from '../models/presupuesto.model';
import { NotificacionGlobalService } from './notificacion-global.service';

const CLAVE_GEMINI_STORAGE = 'cuadra-gemini-config-v1';
const CLAVE_PRESUPUESTO_STORAGE = 'cuadra-presupuesto-mensual-v1';
const CLAVE_HISTORIAL_ANALISIS_STORAGE = 'cuadra-analisis-ia-v1';
export const MODELO_GEMINI_POR_DEFECTO = 'models/gemini-4-hydrogen';

export interface ConfiguracionGeminiIa {
  apiKey: string;
  modelo: string;
}

export type NivelTarjetaIa = 'positivo' | 'advertencia' | 'grave' | 'info';

export interface ReferenciaReglaIa {
  nombre: string;
  fuente: string;
  url: string;
}

export interface TarjetaAnalisisIa {
  nivel: NivelTarjetaIa;
  titulo: string;
  resumen: string;
  puntos: string[];
  referencias?: ReferenciaReglaIa[];
}

const REGLAS_FINANCIERAS_CATALOGO: Record<string, ReferenciaReglaIa> = {
  '50_30_20': {
    nombre: 'Regla 50/30/20',
    fuente: 'All Your Worth',
    url: 'https://en.wikipedia.org/wiki/All_Your_Worth',
  },
  pague_primero: {
    nombre: 'Págate a ti mismo primero',
    fuente: 'CFPB',
    url: 'https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/',
  },
  fondo_emergencia: {
    nombre: 'Fondo de emergencia (3–6 meses)',
    fuente: 'CFPB',
    url: 'https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/',
  },
  vivienda_30: {
    nombre: 'Regla del 30% en vivienda',
    fuente: 'HUD PD&R',
    url: 'https://www.huduser.gov/portal/pdredge/pdr_edge_featd_article_092214.html',
  },
  regla_4_porciento: {
    nombre: 'Regla del 4% (25x anual)',
    fuente: 'Estudio Trinity',
    url: 'https://en.wikipedia.org/wiki/Trinity_study',
  },
};

export type TipoAnalisisIa = 'completo' | 'sueldo_ahorros' | 'gastos_vs_fijo' | 'auditoria_categorias';

export interface OpcionAnalisisIa {
  id: TipoAnalisisIa;
  titulo: string;
  pregunta: string;
  descripcion: string;
  resumenAccion: string;
  recomendado?: boolean;
}

export const OPCIONES_ANALISIS_IA: readonly OpcionAnalisisIa[] = [
  {
    id: 'completo',
    titulo: 'Análisis completo',
    pregunta: '¿Cómo estoy financieramente hoy y qué debo hacer?',
    descripcion: 'Visión general de tu billetera y revisión de categorías mal catalogadas.',
    resumenAccion:
      'La IA revisará toda tu situación y decidirá libremente qué es lo más importante: qué seguir haciendo, qué evitar y si conviene recatalogar alguna categoría.',
    recomendado: true,
  },
  {
    id: 'sueldo_ahorros',
    titulo: 'Ahorrar e invertir más',
    pregunta: '¿Cómo puedo hacer crecer más mi plata con lo que gano?',
    descripcion: 'Busca margen oculto para ahorrar, cuentas que rinden poco y mejores opciones.',
    resumenAccion:
      'Evaluará cuánto logras guardar hoy, si tus cuentas están rindiendo bien o perdiendo potencial, y qué pasos concretos te permiten ahorrar o invertir más sin ahogarte.',
  },
  {
    id: 'gastos_vs_fijo',
    titulo: 'Gastar menos y cuidar el sueldo',
    pregunta: '¿Dónde se me va la plata y mi sueldo fijo alcanza?',
    descripcion: 'Mide si tu sueldo base cubre tus gastos sin extras y detecta fugas.',
    resumenAccion:
      'Comprobará si tu sueldo fijo soporta tus gastos del mes sin depender de ingresos variables, detectará dónde se escapa más dinero y propondrá recortes realistas.',
  },
  {
    id: 'auditoria_categorias',
    titulo: 'Ordenar categorías',
    pregunta: '¿Mis categorías están bien clasificadas como ganancia, gasto o ahorro?',
    descripcion: 'Detecta categorías mal catalogadas y te deja corregirlas todas de una vez.',
    resumenAccion:
      'Revisará una a una tus categorías (su nombre, si suma o resta, y su clasificación actual) para detectar errores y proponerte recatalogarlas juntas con confirmación.',
  },
];

const CLASIFICACIONES_SUMA_VALIDAS = new Set<ClasificacionCategoria>([
  'sueldo_fijo',
  'ingreso_extra',
]);

const CLASIFICACIONES_RESTA_VALIDAS = new Set<ClasificacionCategoria>([
  'ahorro_fijo',
  'inversion_fija',
  'vivienda_fija',
  'servicios_basicos',
  'transporte',
  'alimentacion',
  'suscripciones',
  'compromisos',
  'deudas_cuotas',
  'salud_seguros',
  'educacion',
  'gustos_ocio',
  'otro_gasto',
]);

export interface SugerenciaReclasificacionIa {
  categoriaId: string;
  nombreCategoria: string;
  tipoActual: TipoCategoria;
  clasificacionActual?: ClasificacionCategoria;
  tipoSugerido: TipoCategoria;
  clasificacionSugerida: ClasificacionCategoria;
  motivo: string;
}

export interface RespuestaEstructuradaIa {
  introduccion?: string;
  tarjetas: TarjetaAnalisisIa[];
  reclasificaciones?: SugerenciaReclasificacionIa[];
}

export interface ResultadoAnalisisIa {
  texto: string;
  estructurado?: RespuestaEstructuradaIa;
  modeloUtilizado: string;
  tipoAnalisis: TipoAnalisisIa;
  personaId: string;
  fechaIso: string;
}

@Injectable({ providedIn: 'root' })
export class GeminiIaService {
  private readonly notificacion = inject(NotificacionGlobalService);

  private readonly configuracionInterna = signal<ConfiguracionGeminiIa>(
    this.cargarConfiguracion(),
  );

  readonly configuracion = this.configuracionInterna.asReadonly();
  readonly apiKey = computed(() => this.configuracionInterna().apiKey);
  readonly modelo = computed(() => this.configuracionInterna().modelo);
  readonly tieneApiKey = computed(() => this.configuracionInterna().apiKey.trim().length > 0);

  readonly tipoAnalisisSeleccionado = signal<TipoAnalisisIa>('completo');
  readonly cargandoRespuesta = signal<boolean>(false);
  readonly cargandoTipoAnalisis = signal<TipoAnalisisIa | null>(null);
  readonly probandoConexion = signal<boolean>(false);
  private readonly historialInterno = signal<Record<string, ResultadoAnalisisIa>>(
    this.cargarHistorial(),
  );
  readonly historial = this.historialInterno.asReadonly();

  private controladorAnalisisActual: AbortController | null = null;

  guardarConfiguracion(apiKey: string, modelo: string): void {
    const apiKeyLimpia = apiKey.trim();
    const modeloLimpio = modelo.trim() || MODELO_GEMINI_POR_DEFECTO;
    const nuevaConfiguracion: ConfiguracionGeminiIa = {
      apiKey: apiKeyLimpia,
      modelo: modeloLimpio,
    };

    try {
      localStorage.setItem(CLAVE_GEMINI_STORAGE, JSON.stringify(nuevaConfiguracion));
      this.configuracionInterna.set(nuevaConfiguracion);
      this.notificacion.mostrarExito('Configuración de IA guardada');
    } catch {
      this.notificacion.mostrarError('No se pudo guardar la configuración de IA en el navegador');
    }
  }

  seleccionarTipoAnalisis(tipo: TipoAnalisisIa): void {
    this.tipoAnalisisSeleccionado.set(tipo);
  }

  obtenerAnalisisGuardado(
    personaId: string | undefined,
    tipo: TipoAnalisisIa,
  ): ResultadoAnalisisIa | null {
    if (!personaId) return null;
    return this.historialInterno()[this.construirClaveHistorial(personaId, tipo)] ?? null;
  }

  exportarHistorial(personaId?: string): Record<string, ResultadoAnalisisIa> {
    const actual = this.historialInterno();
    if (!personaId) {
      return { ...actual };
    }

    const filtrado: Record<string, ResultadoAnalisisIa> = {};
    for (const [clave, valor] of Object.entries(actual)) {
      if (valor.personaId === personaId || clave.startsWith(`${personaId}::`)) {
        filtrado[clave] = valor;
      }
    }
    return filtrado;
  }

  reemplazarHistorial(analisisIa: unknown): void {
    const limpio = this.normalizarHistorialExterno(analisisIa);
    this.historialInterno.set(limpio);
    this.persistirHistorial(limpio);
  }

  importarHistorialPersona(
    analisisIa: unknown,
    personaIdDestino: string,
    mapaCategoriaIds?: Map<string, string>,
  ): void {
    const entrantes = this.normalizarHistorialExterno(analisisIa);
    const actual = { ...this.historialInterno() };

    for (const [clave, valor] of Object.entries(actual)) {
      if (valor.personaId === personaIdDestino || clave.startsWith(`${personaIdDestino}::`)) {
        delete actual[clave];
      }
    }

    for (const valor of Object.values(entrantes)) {
      const reclasificaciones = valor.estructurado?.reclasificaciones
        ?.map((rec) => {
          const idMapeado = mapaCategoriaIds?.get(rec.categoriaId) ?? rec.categoriaId;
          return { ...rec, categoriaId: idMapeado };
        });

      const estructurado = valor.estructurado
        ? {
            ...valor.estructurado,
            ...(reclasificaciones ? { reclasificaciones } : {}),
          }
        : undefined;

      const claveNueva = this.construirClaveHistorial(personaIdDestino, valor.tipoAnalisis);
      actual[claveNueva] = {
        ...valor,
        personaId: personaIdDestino,
        ...(estructurado ? { estructurado } : {}),
      };
    }

    this.historialInterno.set(actual);
    this.persistirHistorial(actual);
  }

  private normalizarHistorialExterno(crudo: unknown): Record<string, ResultadoAnalisisIa> {
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) {
      return {};
    }

    const tiposValidos = new Set<TipoAnalisisIa>([
      'completo',
      'sueldo_ahorros',
      'gastos_vs_fijo',
      'auditoria_categorias',
    ]);
    const resultado: Record<string, ResultadoAnalisisIa> = {};

    for (const [clave, item] of Object.entries(crudo as Record<string, unknown>)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const texto = typeof obj['texto'] === 'string' ? obj['texto'] : '';
      const modeloUtilizado =
        typeof obj['modeloUtilizado'] === 'string' ? obj['modeloUtilizado'] : MODELO_GEMINI_POR_DEFECTO;
      const fechaIso = typeof obj['fechaIso'] === 'string' ? obj['fechaIso'] : new Date().toISOString();
      const tipoAnalisis = tiposValidos.has(obj['tipoAnalisis'] as TipoAnalisisIa)
        ? (obj['tipoAnalisis'] as TipoAnalisisIa)
        : 'completo';
      const personaId =
        typeof obj['personaId'] === 'string' && obj['personaId'].trim()
          ? obj['personaId'].trim()
          : clave.split('::')[0] || '';

      if (!personaId || !texto) continue;

      const claveNormalizada = this.construirClaveHistorial(personaId, tipoAnalisis);
      resultado[claveNormalizada] = {
        texto,
        ...(obj['estructurado'] && typeof obj['estructurado'] === 'object'
          ? { estructurado: obj['estructurado'] as RespuestaEstructuradaIa }
          : {}),
        modeloUtilizado,
        tipoAnalisis,
        personaId,
        fechaIso,
      };
    }

    return resultado;
  }

  private persistirHistorial(historial: Record<string, ResultadoAnalisisIa>): void {
    try {
      localStorage.setItem(CLAVE_HISTORIAL_ANALISIS_STORAGE, JSON.stringify(historial));
    } catch {
      this.notificacion.mostrarError(
        'No se pudo guardar el historial del análisis en el navegador',
      );
    }
  }

  cancelarAnalisis(): void {
    if (this.controladorAnalisisActual) {
      this.controladorAnalisisActual.abort();
      this.controladorAnalisisActual = null;
    }
    this.cargandoRespuesta.set(false);
    this.cargandoTipoAnalisis.set(null);
  }

  iniciarAnalisisPresupuesto(tipo?: TipoAnalisisIa): Observable<boolean> {
    return defer(() => {
      const { apiKey, modelo } = this.configuracionInterna();
      if (!apiKey.trim()) {
        throw new Error('Configura tu API Key en "Conectar IA" antes de analizar.');
      }

      const jsonPresupuesto = localStorage.getItem(CLAVE_PRESUPUESTO_STORAGE);
      if (!jsonPresupuesto) {
        throw new Error('No se encontró información de presupuesto guardada en este navegador.');
      }

      const tipoActivo = tipo ?? this.tipoAnalisisSeleccionado();
      this.tipoAnalisisSeleccionado.set(tipoActivo);

      const {
        personaId,
        json: jsonPersonaActiva,
        mapaCategorias,
      } = this.extraerJsonPersonaActiva(jsonPresupuesto);
      this.controladorAnalisisActual?.abort();
      const controlador = new AbortController();
      this.controladorAnalisisActual = controlador;

      this.cargandoRespuesta.set(true);
      this.cargandoTipoAnalisis.set(tipoActivo);

      const modeloActivo = modelo.trim() || MODELO_GEMINI_POR_DEFECTO;
      const prompt = this.construirPromptPresupuesto(jsonPersonaActiva, tipoActivo);

      return from(
        this.ejecutarInteraccionGemini(
          apiKey.trim(),
          modeloActivo,
          prompt,
          controlador.signal,
          mapaCategorias,
        ),
      ).pipe(
        timeout(45000),
        tap((respuesta) => {
          const resultado: ResultadoAnalisisIa = {
            texto: respuesta.texto,
            estructurado: respuesta.estructurado,
            modeloUtilizado: modeloActivo,
            tipoAnalisis: tipoActivo,
            personaId,
            fechaIso: new Date().toISOString(),
          };
          this.guardarEnHistorial(resultado);
          this.notificacion.mostrarExito('Análisis con IA completado');
        }),
        map(() => true),
      );
    }).pipe(
      catchError((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return of(false);
        }
        const mensaje = this.obtenerMensajeErrorAmigable(
          error,
          'Ocurrió un error al consultar Gemini Studio.',
        );
        this.notificacion.mostrarError('No se pudo generar el análisis', mensaje);
        return of(false);
      }),
      finalize(() => {
        this.controladorAnalisisActual?.abort();
        this.controladorAnalisisActual = null;
        this.cargandoRespuesta.set(false);
        this.cargandoTipoAnalisis.set(null);
      }),
    );
  }

  probarConexion(apiKey: string, modelo: string): Observable<boolean> {
    return defer(() => {
      const apiKeyLimpia = apiKey.trim();
      if (!apiKeyLimpia) {
        throw new Error('Ingresa una API Key de Gemini para probar la conexión.');
      }

      const modeloActivo = modelo.trim() || MODELO_GEMINI_POR_DEFECTO;
      this.probandoConexion.set(true);

      return from(this.ejecutarPruebaConexion(apiKeyLimpia, modeloActivo)).pipe(
        tap(() => {
          this.notificacion.mostrarExito(
            'Conexión verificada',
            'La API Key y el modelo respondieron correctamente',
          );
        }),
        map(() => true),
      );
    }).pipe(
      catchError((error: unknown) => {
        const mensaje = this.obtenerMensajeErrorAmigable(
          error,
          'No se pudo conectar con Gemini Studio. Revisa tu API Key y modelo.',
        );
        this.notificacion.mostrarError('Error de conexión con Gemini', mensaje);
        return of(false);
      }),
      finalize(() => {
        this.probandoConexion.set(false);
      }),
    );
  }

  private async ejecutarPruebaConexion(apiKey: string, modelo: string): Promise<void> {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { retryOptions: { attempts: 1 } },
    });

    const interaction = await ai.interactions.create(
      {
        model: modelo,
        input: 'Responde únicamente con la palabra OK.',
        generation_config: {
          max_output_tokens: 16,
          thinking_level: 'low',
        },
      },
      { retries: { strategy: 'none' } },
    );

    const texto = this.extraerTextoRespuesta(interaction);
    if (!texto) {
      throw new Error('El modelo no devolvió respuesta.');
    }
  }

  private async ejecutarInteraccionGemini(
    apiKey: string,
    modelo: string,
    input: string,
    signal: AbortSignal,
    mapaCategorias?: Map<string, CategoriaPresupuesto>,
  ): Promise<{
    texto: string;
    estructurado?: RespuestaEstructuradaIa;
  }> {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { retryOptions: { attempts: 1 } },
    });

    const generationConfig: Interactions.GenerationConfig = {
      max_output_tokens: 4096,
      thinking_level: 'low',
    };

    const interaction = await ai.interactions.create(
      {
        model: modelo,
        input,
        generation_config: generationConfig,
      },
      { signal, retries: { strategy: 'none' } },
    );

    const texto = this.extraerTextoRespuesta(interaction);
    if (!texto) {
      throw new Error('La IA no devolvió contenido de texto en su respuesta.');
    }

    const estructurado = this.parsearRespuestaEstructurada(texto, mapaCategorias);

    return {
      texto,
      estructurado,
    };
  }

  private obtenerMensajeErrorAmigable(error: unknown, mensajePorDefecto: string): string {
    if (error instanceof TimeoutError) {
      return 'La IA tardó demasiado en responder. Intenta nuevamente.';
    }

    const textoCrudo =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : '';
    const detalleApi = this.extraerDetalleErrorApi(textoCrudo);
    const codigo = (
      detalleApi.codigo ||
      (typeof (error as { code?: unknown })?.code === 'string'
        ? (error as { code: string }).code
        : '')
    ).toLowerCase();
    const estado = (error as { status?: unknown; statusCode?: unknown })?.status ??
      (error as { statusCode?: unknown })?.statusCode;
    const mensajeEvaluar = (detalleApi.mensaje || textoCrudo).toLowerCase();

    if (
      codigo === 'service_unavailable' ||
      estado === 503 ||
      mensajeEvaluar.includes('high demand') ||
      mensajeEvaluar.includes('overloaded') ||
      mensajeEvaluar.includes('service_unavailable')
    ) {
      return 'El modelo está con alta demanda en este momento. Intenta nuevamente más tarde.';
    }

    if (
      codigo === 'rate_limit_exceeded' ||
      codigo === 'resource_exhausted' ||
      estado === 429 ||
      mensajeEvaluar.includes('quota') ||
      mensajeEvaluar.includes('rate limit')
    ) {
      return 'Se alcanzó el límite temporal de solicitudes. Espera un momento e intenta de nuevo.';
    }

    if (
      codigo === 'unauthenticated' ||
      codigo === 'permission_denied' ||
      codigo === 'invalid_api_key' ||
      estado === 401 ||
      estado === 403 ||
      mensajeEvaluar.includes('api key not valid')
    ) {
      return 'La API Key no es válida o no tiene permisos para este modelo.';
    }

    if (codigo === 'not_found' || estado === 404) {
      return 'No se encontró el modelo configurado. Verifica el nombre del modelo.';
    }

    return detalleApi.mensaje || textoCrudo || mensajePorDefecto;
  }

  private extraerDetalleErrorApi(textoCrudo: string): { codigo?: string; mensaje?: string } {
    const inicioJson = textoCrudo.indexOf('{');
    const finJson = textoCrudo.lastIndexOf('}');
    if (inicioJson === -1 || finJson <= inicioJson) {
      return {};
    }

    try {
      const parseado = JSON.parse(textoCrudo.slice(inicioJson, finJson + 1)) as {
        error?: { code?: unknown; message?: unknown };
        code?: unknown;
        message?: unknown;
      };
      const origen = parseado.error ?? parseado;
      return {
        codigo: typeof origen.code === 'string' ? origen.code : undefined,
        mensaje: typeof origen.message === 'string' ? origen.message.trim() : undefined,
      };
    } catch {
      return {};
    }
  }

  private extraerJsonPersonaActiva(jsonCrudo: string): {
    personaId: string;
    json: string;
    mapaCategorias: Map<string, CategoriaPresupuesto>;
  } {
    let estado: EstadoPresupuesto;
    try {
      estado = JSON.parse(jsonCrudo) as EstadoPresupuesto;
    } catch {
      throw new Error('El respaldo local del presupuesto no tiene un formato JSON válido.');
    }

    const personaActiva = estado.personas?.find((p) => p.id === estado.personaActivaId);
    if (!personaActiva) {
      throw new Error('Selecciona o crea una billetera activa antes de analizar.');
    }

    const mapaCategorias = new Map(
      (estado.categorias ?? [])
        .filter((c) => c.personaId === personaActiva.id)
        .map((c) => [c.id, c]),
    );
    const categoriasPersona = Array.from(mapaCategorias.values());
    const proyeccionesPersona = (estado.proyeccionesAhorro ?? []).filter(
      (p) => p.personaId === personaActiva.id,
    );
    const cuentasPersona = (estado.cuentasAhorro ?? []).filter(
      (c) => c.personaId === personaActiva.id,
    );

    let sueldoFijo = 0;
    let ingresoExtra = 0;
    let gastoRealFijo = 0;
    let gastoVivienda = 0;
    let ahorroInversion = 0;
    let impactoPausadasNeto = 0;
    let cantidadPausadas = 0;

    for (const cat of categoriasPersona) {
      if (!cat.activa) {
        cantidadPausadas++;
        impactoPausadasNeto += cat.tipo === 'suma' ? cat.monto : -cat.monto;
        continue;
      }
      if (cat.tipo === 'suma') {
        if (cat.clasificacion === 'ingreso_extra') {
          ingresoExtra += cat.monto;
        } else {
          sueldoFijo += cat.monto;
        }
      } else if (cat.clasificacion === 'ahorro_fijo' || cat.clasificacion === 'inversion_fija') {
        ahorroInversion += cat.monto;
      } else {
        gastoRealFijo += cat.monto;
        if (cat.clasificacion === 'vivienda_fija') {
          gastoVivienda += cat.monto;
        }
      }
    }

    const ingresoTotal = sueldoFijo + ingresoExtra;
    const dineroLibre = ingresoTotal - gastoRealFijo - ahorroInversion;
    const patrimonioAhorro = cuentasPersona.reduce((acc, c) => acc + c.monto, 0);
    const mesesRespaldo =
      gastoRealFijo > 0 ? Number((patrimonioAhorro / gastoRealFijo).toFixed(1)) : null;

    const payload: Record<string, unknown> = {
      perfil: {
        nombre: personaActiva.nombre,
        ...(personaActiva.edad !== undefined ? { edad: personaActiva.edad } : {}),
        ...(personaActiva.situacionVivienda
          ? { situacionVivienda: personaActiva.situacionVivienda }
          : {}),
        ...(personaActiva.objetivoPrincipal
          ? { objetivoPrincipal: personaActiva.objetivoPrincipal }
          : {}),
        ...(personaActiva.perfilRiesgo ? { perfilRiesgo: personaActiva.perfilRiesgo } : {}),
        ...(personaActiva.contextoPersonal
          ? { contextoPersonal: personaActiva.contextoPersonal }
          : {}),
      },
      resumen: {
        ingresoTotal,
        sueldoFijo,
        ingresoExtra,
        gastoRealFijo,
        ...(gastoVivienda > 0 ? { gastoVivienda } : {}),
        ahorroInversion,
        dineroLibre,
        patrimonioAhorro,
        ...(mesesRespaldo !== null ? { mesesRespaldo } : {}),
        ...(cantidadPausadas > 0 ? { cantidadPausadas, impactoPausadasNeto } : {}),
      },
      categorias: categoriasPersona.map((c) => ({
        id: c.id,
        n: c.nombre,
        t: c.tipo,
        ...(c.clasificacion ? { cl: c.clasificacion } : {}),
        m: c.monto,
        a: c.activa,
      })),
    };

    if (cuentasPersona.length > 0) {
      payload['cuentasAhorro'] = cuentasPersona.map((c) => ({
        n: c.nombre,
        m: c.monto,
        ...(c.tasaAnual !== undefined ? { tasaAnual: c.tasaAnual } : {}),
      }));
    }

    if (proyeccionesPersona.length > 0) {
      payload['proyeccionesAhorro'] = proyeccionesPersona.map((p) => ({
        n: p.nombre,
        meses: p.meses,
        categorias: p.categoriaIds
          .map((id) => mapaCategorias.get(id)?.nombre)
          .filter((nombre): nombre is string => Boolean(nombre)),
      }));
    }

    return {
      personaId: personaActiva.id,
      json: JSON.stringify(payload),
      mapaCategorias,
    };
  }

  private construirPromptPresupuesto(jsonPersonaActiva: string, tipo: TipoAnalisisIa): string {
    const instruccionesEnfoque = this.obtenerInstruccionesEnfoque(tipo);

    return [
      'Eres un asesor financiero personal experto en presupuestos mensuales fijos en CLP (app Cuadra).',
      'Cuadra modela estructura mensual recurrente (sin historial diario): "a":true integra el presupuesto actual; "a":false son escenarios pausados.',
      'Claves en categorias: id=identificador, n=nombre, t=tipo("suma"|"resta"), cl=clasificacion, m=monto CLP, a=activa.',
      'Clasificaciones válidas: para t="suma" -> "sueldo_fijo", "ingreso_extra". Para t="resta" -> "ahorro_fijo", "inversion_fija", "vivienda_fija", "servicios_basicos", "transporte", "alimentacion", "suscripciones", "compromisos", "deudas_cuotas", "salud_seguros", "educacion", "gustos_ocio", "otro_gasto".',
      '',
      'Criterios generales (MUY IMPORTANTE - 100% enfocado en el usuario):',
      '- Lenguaje 100% humano y cercano: escribe como un asesor amigable que le habla a alguien sin conocimientos técnicos. PROHIBIDO escribir claves internas en el texto visible (nunca escribas "otro_gasto", "sueldo_fijo", "ingreso_extra", "ahorro_fijo", "inversion_fija", "vivienda_fija", "dineroLibre", "tasaAnual", "gastoRealFijo", etc.); tradúcelo siempre a español cotidiano ("Otros gastos", "sueldo fijo", "ingresos extra", "dinero disponible", "interés anual", "gastos del mes").',
      '- NO repitas lo obvio ni hagas listas frías de lo que el usuario ya ve en su pantalla. En vez de solo describir cifras ("tienes X en Y"), INTERPRETA qué significa para su vida real, explica el PORQUÉ de forma simple (por ejemplo, qué gana o pierde su dinero si lo deja quieto o si gasta mucho en cierto ítem) y dale una opinión clara: qué está haciendo bien para que siga así, qué conviene cambiar y cómo hacerlo paso a paso.',
      '- NUNCA dejes una advertencia o problema sin solución: cada vez que señales algo negativo o una advertencia (ej. dinero concentrado en una cuenta, plata sin interés perdiendo contra la inflación, gastos altos o baja inversión), entrega opciones concretas de qué hacer para mejorarlo (ej. cuentas remuneradas, depósitos a plazo, fondos mutuos conservadores/moderados, ETFs o APV según su objetivo, plazo y perfil de riesgo, o cómo redistribuir montos).',
      '- Incluye siempre al menos una tarjeta de nivel "info" (Sugerencia) que tome las advertencias detectadas y entregue un plan claro con alternativas aplicables paso a paso (qué opciones existen, qué monto o porcentaje conviene mover y por qué).',
      '- Usa solo cifras exactas del JSON ("$X.XXX" y "%"). No inventes montos ni recalcules lo ya entregado en "resumen".',
      '- Si existe "perfil.edad", "situacionVivienda", "objetivoPrincipal", "perfilRiesgo" o "contextoPersonal", úsalos para adaptar tus consejos a su realidad concreta (por ejemplo, no recomiendes inversiones volátiles si su objetivo es a corto plazo, y considera si paga o no arriendo).',
      '- En "introduccion" entrega un resumen claro, humano y detallado (3 a 5 frases directas): 1) cómo está financieramente según su edad/etapa (si va por buen camino, estable o en riesgo); 2) qué debe SEGUIR haciendo porque le funciona bien; 3) qué NO debería seguir haciendo o qué conviene ajustar; 4) recomendación concreta de mejora (ej. mejores formas de ahorrar o invertir).',
      '- Referencias opcionales (cítalas por ID en "reglas" solo si realmente aplican al caso; NO estás obligado a usarlas ni a seguir un guion fijo; NO escribas URLs en el texto):',
      '  * "50_30_20": 50% necesidades, 30% estilo de vida, 20% ahorro/inversión sobre ingresos.',
      '  * "pague_primero": separar el ahorro al inicio del mes antes de gastar.',
      '  * "fondo_emergencia": respaldo de 3-6 meses de gastos en cuentas disponibles.',
      '  * "vivienda_30": mantener vivienda idealmente ≤30% del ingreso.',
      '  * "regla_4_porciento": meta largo plazo = 25x gasto anual (tasa retiro 4%).',
      '',
      ...instruccionesEnfoque,
      '',
      'Responde SOLO con JSON válido (sin markdown ni texto extra):',
      '{"introduccion":"Resumen claro y humano (3-5 frases con diagnóstico, qué seguir haciendo, qué evitar/ajustar y recomendación práctica)","tarjetas":[{"nivel":"positivo|advertencia|grave|info","titulo":"Título claro y humano","resumen":"1-2 frases explicando qué significa y por qué importa","puntos":["Consejo práctico o explicación sencilla con cifras exactas"],"reglas":["id_regla_opcional"]}],"reclasificaciones":[{"id":"id_categoria","tipo":"suma|resta","clasificacion":"clave_valida","motivo":"Explicación en lenguaje sencillo de por qué conviene cambiarla"}]}',
      'Niveles: "grave" (déficit, gasto>sueldo fijo o respaldo crítico), "advertencia" (oportunidad de mejora importante, fuga de dinero, dinero perdiendo potencial o dependencia de ingresos variables), "positivo" (buen hábito que conviene mantener), "info" (ideas prácticas, escenarios o plan de acción).',
      'Si todas las categorías están bien catalogadas, omite "reclasificaciones" o envíalo como [].',
      '',
      'Datos:',
      jsonPersonaActiva,
    ].join('\n');
  }

  private obtenerInstruccionesEnfoque(tipo: TipoAnalisisIa): string[] {
    switch (tipo) {
      case 'sueldo_ahorros':
        return [
          'ENFOQUE SOLICITADO: "¿Cómo puedo ahorrar e invertir más con lo que gano?"',
          'Tu objetivo es ayudar al usuario a sacar más provecho a su dinero, sin entrar en auditorías menores de gastos diarios salvo para mostrar de dónde podría salir más ahorro.',
          'Analiza libremente: si está ahorrando poco, justo o demasiado en cuentas con bajo rendimiento; si tiene dinero disponible que podría automatizarse; si sus cuentas de ahorro tienen buena tasa o están quietas sin interés; y si sus metas o proyecciones de ahorro son realistas para su edad.',
          'No sigas una lista rígida: dale consejos claros, humanos y accionables en 3 a 5 tarjetas concisas (máx. 3 puntos por tarjeta) explicando qué mantener y cómo mejorar su ahorro/inversión.',
        ];
      case 'gastos_vs_fijo':
        return [
          'ENFOQUE SOLICITADO: "¿Dónde se me va la plata, cómo gastar menos y mi sueldo fijo alcanza?"',
          'Tu objetivo es hacer una prueba realista del estilo de vida del usuario usando SOLO su sueldo fijo (sin contar ingresos extra para pagar gastos base, aunque puedes mencionar si hoy depende de ellos).',
          'Analiza libremente: si su sueldo fijo cubre cómodamente sus gastos del mes o queda apretado; qué gastos específicos (arriendo, suscripciones, salidas, compras varias o categorías pausadas) están pesando más de la cuenta; y dónde puede recortar o poner topes realistas sin sacrificar su calidad de vida.',
          'No sigas una lista rígida: entrega hallazgos claros y recortes concretos en 3 a 5 tarjetas concisas (máx. 3 puntos por tarjeta).',
        ];
      case 'auditoria_categorias':
        return [
          'ENFOQUE SOLICITADO: Auditoría exclusiva de categorías ("¿Mis categorías están bien clasificadas?").',
          'Tu objetivo principal es revisar CADA categoría de la lista "categorias" (activas y pausadas) evaluando si su tipo (ganancia vs gasto/ahorro) y su clasificación actual corresponden a su nombre real.',
          'Considera todas las clasificaciones disponibles en español cotidiano (Sueldo fijo, Ingreso adicional, Ahorro fijo, Inversión mensual, Vivienda/Arriendo, Servicios básicos, Alimentación, Transporte, Suscripciones, Compromisos y aportes, Deudas y cuotas, Salud y seguros, Educación, Gustos y ocio, Otro gasto fijo).',
          'En "reclasificaciones" incluye TODAS las categorías que estén mal catalogadas con su "id" exacto, "tipo" ("suma"|"resta"), "clasificacion" sugerida y un "motivo" claro en lenguaje sencillo.',
          'En "introduccion" resume cuántas categorías están bien ordenadas y qué beneficio tendrá corregir las que están desordenadas.',
          'Organiza los hallazgos en 2 a 4 tarjetas concisas (máx. 3 puntos breves por tarjeta): qué está bien clasificado, qué conviene mover y si detectas posibles duplicados o transferencias entre cuentas.',
        ];
      case 'completo':
        return [
          'ENFOQUE SOLICITADO: Análisis completo y libre ("¿Cómo estoy financieramente hoy y qué debo hacer?").',
          'Revisa todos los datos de la billetera (ingresos, gastos, ahorro/inversión, cuentas, proyecciones, categorías pausadas y edad si está disponible) y decide libremente qué hallazgos, alertas, fortalezas y recomendaciones son más relevantes para esta persona.',
          'Audita también las categorías: evalúa si cada categoría está bien catalogada (si es ganancia o gasto/ahorro, y si su clasificación corresponde a su nombre), indica si sus montos/hábitos son positivos o riesgosos, y reporta en "reclasificaciones" únicamente las categorías que estén mal catalogadas con su "id" exacto, "tipo" y "clasificacion" sugeridos.',
          'No sigas una lista fija ni fuerces reglas que no aporten al caso. Organiza tus conclusiones en 3 a 6 tarjetas concisas (máx. 3 puntos breves por tarjeta).',
        ];
    }
  }

  private parsearRespuestaEstructurada(
    textoCrudo: string,
    mapaCategorias?: Map<string, CategoriaPresupuesto>,
  ): RespuestaEstructuradaIa | undefined {
    const limpio = textoCrudo
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const inicioJson = limpio.indexOf('{');
    const finJson = limpio.lastIndexOf('}');
    if (inicioJson === -1 || finJson <= inicioJson) {
      return undefined;
    }

    try {
      const candidato = JSON.parse(limpio.slice(inicioJson, finJson + 1)) as {
        introduccion?: unknown;
        tarjetas?: unknown;
        reclasificaciones?: unknown;
      };

      if (!Array.isArray(candidato.tarjetas) || candidato.tarjetas.length === 0) {
        return undefined;
      }

      const nivelesValidos = new Set<NivelTarjetaIa>(['positivo', 'advertencia', 'grave', 'info']);
      const tarjetas: TarjetaAnalisisIa[] = [];

      for (const item of candidato.tarjetas) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const nivelCrudo = typeof obj['nivel'] === 'string' ? obj['nivel'].toLowerCase() : 'info';
        const nivel: NivelTarjetaIa = nivelesValidos.has(nivelCrudo as NivelTarjetaIa)
          ? (nivelCrudo as NivelTarjetaIa)
          : 'info';
        const titulo = typeof obj['titulo'] === 'string' ? obj['titulo'].trim() : '';
        const resumen = typeof obj['resumen'] === 'string' ? obj['resumen'].trim() : '';
        const puntos = Array.isArray(obj['puntos'])
          ? obj['puntos']
              .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
              .map((p) => p.trim())
          : [];
        const referencias = Array.isArray(obj['reglas'])
          ? Array.from(
              new Set(
                obj['reglas'].filter(
                  (r): r is string =>
                    typeof r === 'string' && Object.prototype.hasOwnProperty.call(REGLAS_FINANCIERAS_CATALOGO, r.trim()),
                ).map((r) => r.trim()),
              ),
            ).map((id) => REGLAS_FINANCIERAS_CATALOGO[id])
          : [];

        if (titulo || resumen || puntos.length > 0) {
          tarjetas.push({
            nivel,
            titulo,
            resumen,
            puntos,
            ...(referencias.length > 0 ? { referencias } : {}),
          });
        }
      }

      if (tarjetas.length === 0) {
        return undefined;
      }

      const reclasificaciones = this.parsearReclasificaciones(
        candidato.reclasificaciones,
        mapaCategorias,
      );

      return {
        introduccion:
          typeof candidato.introduccion === 'string' && candidato.introduccion.trim()
            ? candidato.introduccion.trim()
            : undefined,
        tarjetas,
        ...(reclasificaciones.length > 0 ? { reclasificaciones } : {}),
      };
    } catch {
      return undefined;
    }
  }

  private parsearReclasificaciones(
    crudo: unknown,
    mapaCategorias?: Map<string, CategoriaPresupuesto>,
  ): SugerenciaReclasificacionIa[] {
    if (!Array.isArray(crudo) || !mapaCategorias) {
      return [];
    }

    const resultado: SugerenciaReclasificacionIa[] = [];
    const idsVistos = new Set<string>();

    for (const item of crudo) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const categoriaId = typeof obj['id'] === 'string' ? obj['id'].trim() : '';
      if (!categoriaId || idsVistos.has(categoriaId)) continue;

      const categoriaActual = mapaCategorias.get(categoriaId);
      if (!categoriaActual) continue;

      const tipoSugerido = obj['tipo'] === 'suma' || obj['tipo'] === 'resta' ? obj['tipo'] : null;
      const clasificacionCruda =
        typeof obj['clasificacion'] === 'string'
          ? (obj['clasificacion'].trim() as ClasificacionCategoria)
          : null;
      if (!tipoSugerido || !clasificacionCruda) continue;

      const clasificacionValida =
        tipoSugerido === 'suma'
          ? CLASIFICACIONES_SUMA_VALIDAS.has(clasificacionCruda)
          : CLASIFICACIONES_RESTA_VALIDAS.has(clasificacionCruda);
      if (!clasificacionValida) continue;

      if (
        categoriaActual.tipo === tipoSugerido &&
        categoriaActual.clasificacion === clasificacionCruda
      ) {
        continue;
      }

      const motivo =
        typeof obj['motivo'] === 'string' && obj['motivo'].trim()
          ? obj['motivo'].trim()
          : 'Clasificación sugerida según el nombre y naturaleza de la categoría.';

      idsVistos.add(categoriaId);
      resultado.push({
        categoriaId,
        nombreCategoria: categoriaActual.nombre,
        tipoActual: categoriaActual.tipo,
        clasificacionActual: categoriaActual.clasificacion,
        tipoSugerido,
        clasificacionSugerida: clasificacionCruda,
        motivo,
      });
    }

    return resultado;
  }

  private extraerTextoRespuesta(interaction: Interactions.Interaction): string {
    const pasos = interaction.steps;
    if (!pasos || pasos.length === 0) {
      return '';
    }

    const ultimoPaso = pasos.at(-1);
    const textoUltimo = this.extraerTextoDePaso(ultimoPaso);
    if (textoUltimo) {
      return textoUltimo;
    }

    for (let indice = pasos.length - 1; indice >= 0; indice--) {
      const texto = this.extraerTextoDePaso(pasos[indice]);
      if (texto) {
        return texto;
      }
    }

    return '';
  }

  private extraerTextoDePaso(paso: Interactions.Step | undefined): string {
    if (!paso || paso.type !== 'model_output' || !paso.content) {
      return '';
    }

    return paso.content
      .filter((bloque): bloque is Interactions.TextContent => bloque.type === 'text')
      .map((bloque) => bloque.text.trim())
      .filter((texto) => texto.length > 0)
      .join('\n\n');
  }

  private construirClaveHistorial(personaId: string, tipo: TipoAnalisisIa): string {
    return `${personaId}::${tipo}`;
  }

  private guardarEnHistorial(resultado: ResultadoAnalisisIa): void {
    const clave = this.construirClaveHistorial(resultado.personaId, resultado.tipoAnalisis);
    const actualizado = {
      ...this.historialInterno(),
      [clave]: resultado,
    };
    this.historialInterno.set(actualizado);

    try {
      localStorage.setItem(CLAVE_HISTORIAL_ANALISIS_STORAGE, JSON.stringify(actualizado));
    } catch {
      this.notificacion.mostrarError(
        'No se pudo guardar el historial del análisis en el navegador',
      );
    }
  }

  private cargarHistorial(): Record<string, ResultadoAnalisisIa> {
    try {
      const crudo = localStorage.getItem(CLAVE_HISTORIAL_ANALISIS_STORAGE);
      if (!crudo) return {};
      const parseado = JSON.parse(crudo);
      if (!parseado || typeof parseado !== 'object' || Array.isArray(parseado)) {
        return {};
      }
      return parseado as Record<string, ResultadoAnalisisIa>;
    } catch {
      return {};
    }
  }

  private cargarConfiguracion(): ConfiguracionGeminiIa {
    try {
      const crudo = localStorage.getItem(CLAVE_GEMINI_STORAGE);
      if (!crudo) {
        return { apiKey: '', modelo: MODELO_GEMINI_POR_DEFECTO };
      }

      const parseado = JSON.parse(crudo) as Partial<ConfiguracionGeminiIa>;
      return {
        apiKey: typeof parseado.apiKey === 'string' ? parseado.apiKey : '',
        modelo:
          typeof parseado.modelo === 'string' && parseado.modelo.trim()
            ? parseado.modelo
            : MODELO_GEMINI_POR_DEFECTO,
      };
    } catch {
      return { apiKey: '', modelo: MODELO_GEMINI_POR_DEFECTO };
    }
  }
}
