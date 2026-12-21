import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, of } from 'rxjs';
import {
  AhorroAcumuladoProyectado,
  CategoriaPresupuesto,
  ClasificacionCategoria,
  ContextoFinancieroPersona,
  CuentaAhorro,
  ElementoDistribucion,
  EstadoPresupuesto,
  PersonaPresupuesto,
  PlantillaCategoriaFija,
  ProyeccionAhorro,
  ProyeccionCalculada,
  ResumenPersona,
  TipoCategoria,
} from '../models/presupuesto.model';
import { NotificacionGlobalService, TipoNotificacion } from './notificacion-global.service';
import { GeminiIaService } from './gemini-ia.service';
import { generarColorRgbAleatorio } from '../shared/utilidades/colores-rgb';

const CLAVE_PRESUPUESTO_STORAGE = 'cuadra-presupuesto-mensual-v1';
const CLAVE_PRIVACIDAD_STORAGE = 'cuadra-privacidad-montos-v1';

export interface CambioClasificacionCategoria {
  categoriaId: string;
  tipo: TipoCategoria;
  clasificacion: ClasificacionCategoria;
}

export const COLORES_CATEGORIA_SUGERIDOS: string[] = [
  '#16a34a',
  '#0d9488',
  '#0071e3',
  '#0284c7',
  '#ca8a04',
  '#ea580c',
  '#dc2626',
  '#e11d48',
  '#78716c',
  '#475569',
];

export const PLANTILLAS_CATEGORIAS_FIJAS: PlantillaCategoriaFija[] = [
  {
    clave: 'sueldo_fijo',
    etiqueta: 'Sueldo fijo',
    nombreSugerido: 'Sueldo líquido',
    tipo: 'suma',
    esAhorro: false,
    colorSugerido: '#16a34a',
    descripcion: 'Ingreso mensual estable para calcular tus metas y margen libre.',
  },
  {
    clave: 'ingreso_extra',
    etiqueta: 'Ingreso adicional',
    nombreSugerido: 'Ingreso extra',
    tipo: 'suma',
    esAhorro: false,
    colorSugerido: '#0d9488',
    descripcion: 'Honorarios, rentas o ingresos complementarios recurrentes.',
  },
  {
    clave: 'ahorro_fijo',
    etiqueta: 'Ahorro fijo',
    nombreSugerido: 'Ahorro fijo',
    tipo: 'resta',
    esAhorro: true,
    colorSugerido: '#1e62ec',
    descripcion: 'Se aparta de tu disponible para gastar y se proyecta a 6, 12 y 24 meses.',
  },
  {
    clave: 'inversion_fija',
    etiqueta: 'Inversión mensual',
    nombreSugerido: 'Inversión mensual',
    tipo: 'resta',
    esAhorro: true,
    colorSugerido: '#0d9488',
    descripcion: 'Aporte periódico a fondos o patrimonio; incluido en tu proyección.',
  },
  {
    clave: 'vivienda_fija',
    etiqueta: 'Vivienda / Arriendo',
    nombreSugerido: 'Arriendo o dividendo',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#0071e3',
    descripcion: 'Compromiso mensual principal de vivienda.',
  },
  {
    clave: 'servicios_basicos',
    etiqueta: 'Servicios básicos',
    nombreSugerido: 'Servicios del hogar',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#0284c7',
    descripcion: 'Luz, agua, gas o internet residencial.',
  },
  {
    clave: 'alimentacion',
    etiqueta: 'Alimentación',
    nombreSugerido: 'Supermercado mensual',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#ca8a04',
    descripcion: 'Presupuesto base de supermercado y compras del mes.',
  },
  {
    clave: 'transporte',
    etiqueta: 'Transporte',
    nombreSugerido: 'Transporte y bencina',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#ea580c',
    descripcion: 'Movilización, combustible o estacionamiento mensual.',
  },
  {
    clave: 'suscripciones',
    etiqueta: 'Suscripciones',
    nombreSugerido: 'Suscripciones',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#78716c',
    descripcion: 'Membresías, aplicaciones y servicios digitales recurrentes.',
  },
  {
    clave: 'compromisos',
    etiqueta: 'Compromisos y aportes',
    nombreSugerido: 'Compromiso mensual',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#db2777',
    descripcion: 'Pagos acordados a personas, familia, pensión o aportes fijos.',
  },
  {
    clave: 'deudas_cuotas',
    etiqueta: 'Deudas y cuotas',
    nombreSugerido: 'Cuota o crédito',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#dc2626',
    descripcion: 'Tarjetas de crédito, préstamos o compras en cuotas mensuales.',
  },
  {
    clave: 'salud_seguros',
    etiqueta: 'Salud y seguros',
    nombreSugerido: 'Salud o seguro',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#059669',
    descripcion: 'Plan de salud, medicamentos, consultas o seguros personales.',
  },
  {
    clave: 'educacion',
    etiqueta: 'Educación',
    nombreSugerido: 'Estudios o cursos',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#7c3aed',
    descripcion: 'Universidad, cursos, colegiatura o formación continua.',
  },
  {
    clave: 'gustos_ocio',
    etiqueta: 'Gustos y ocio',
    nombreSugerido: 'Gustos y salidas',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#d97706',
    descripcion: 'Salidas, restaurantes, entretenimiento o compras personales.',
  },
  {
    clave: 'otro_gasto',
    etiqueta: 'Otro gasto fijo',
    nombreSugerido: '',
    tipo: 'resta',
    esAhorro: false,
    colorSugerido: '#475569',
    descripcion: 'Cualquier otro compromiso mensual fijo de tu billetera.',
  },
];

const COLORES_IDENTIDAD_PERSONAS: string[] = [
  '#0071e3',
  '#0d9488',
  '#ea580c',
  '#16a34a',
  '#ca8a04',
  '#e11d48',
];

@Injectable({ providedIn: 'root' })
export class PresupuestoService {
  private readonly notificacion = inject(NotificacionGlobalService);
  private readonly servicioGemini = inject(GeminiIaService);
  private readonly estado = signal<EstadoPresupuesto>(this.cargarEstadoInicial());
  private readonly privacidadInicial = this.leerPrivacidadInicial();

  readonly ocultarGanancias = signal<boolean>(this.privacidadInicial.ocultarGanancias);
  readonly ocultarGastos = signal<boolean>(this.privacidadInicial.ocultarGastos);
  readonly ocultarAhorro = signal<boolean>(this.privacidadInicial.ocultarAhorro);

  readonly personas = computed(() => this.estado().personas);
  readonly personaActivaId = computed(() => this.estado().personaActivaId);
  readonly categorias = computed(() => this.estado().categorias);
  readonly proyecciones = computed(() => this.estado().proyeccionesAhorro);

  readonly proyeccionesPersonaActiva = computed<ProyeccionCalculada[]>(() => {
    const activa = this.personaActiva();
    if (!activa) return [];
    return this.calcularProyeccionesPersona(activa.id);
  });

  readonly cuentasAhorroPersonaActiva = computed<CuentaAhorro[]>(() => {
    const idActiva = this.personaActiva()?.id;
    if (!idActiva) return [];
    return (this.estado().cuentasAhorro ?? []).filter((c) => c.personaId === idActiva);
  });

  readonly totalAhorroCuentasPersonaActiva = computed<number>(() =>
    Math.round(
      this.cuentasAhorroPersonaActiva().reduce((acum, c) => acum + c.monto, 0) * 100,
    ) / 100,
  );

  readonly totalInteresCuentasPersonaActiva = computed<number>(() =>
    Math.round(
      this.cuentasAhorroPersonaActiva().reduce(
        (acum, c) => acum + this.calcularRendimientoMensualCuenta(c),
        0,
      ) * 100,
    ) / 100,
  );

  readonly ahorroAcumuladoProyectadoPersonaActiva = computed<AhorroAcumuladoProyectado | null>(() => {
    const persona = this.personaActiva();
    const resumen = this.resumenPersonaActiva();
    if (!persona || !resumen) return null;
    return this.calcularAhorroAcumuladoProyectado(persona, resumen);
  });

  readonly personaActiva = computed<PersonaPresupuesto | null>(() => {
    const lista = this.personas();
    if (lista.length === 0) return null;
    return lista.find((p) => p.id === this.personaActivaId()) ?? lista[0];
  });

  readonly categoriasPersonaActiva = computed<CategoriaPresupuesto[]>(() => {
    const idActiva = this.personaActiva()?.id;
    if (!idActiva) return [];
    return this.categorias().filter((c) => c.personaId === idActiva);
  });

  readonly resumenesTodasPersonas = computed<ResumenPersona[]>(() =>
    this.personas().map((persona) => this.calcularResumenPersona(persona)),
  );

  readonly resumenPersonaActiva = computed<ResumenPersona | null>(() => {
    const activa = this.personaActiva();
    if (!activa) return null;
    return (
      this.resumenesTodasPersonas().find((r) => r.persona.id === activa.id) ??
      this.calcularResumenPersona(activa)
    );
  });

  formatearMonto(valor: number, mostrarSigno = false): string {
    const absoluto = Math.round(Math.abs(valor));
    const formateado = new Intl.NumberFormat('es-CL', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(absoluto);

    if (valor < 0) {
      return `-$${formateado}`;
    }
    if (mostrarSigno && valor > 0) {
      return `+$${formateado}`;
    }
    return `$${formateado}`;
  }

  obtenerPlantilla(clasificacion: ClasificacionCategoria): PlantillaCategoriaFija | undefined {
    return PLANTILLAS_CATEGORIAS_FIJAS.find((p) => p.clave === clasificacion);
  }

  obtenerClasificacionEfectiva(categoria: CategoriaPresupuesto): ClasificacionCategoria {
    if (categoria.clasificacion) {
      return categoria.clasificacion;
    }

    const texto = categoria.nombre.toLowerCase();
    if (categoria.tipo === 'suma') {
      if (texto.includes('sueldo') || texto.includes('salario') || texto.includes('nómina')) {
        return 'sueldo_fijo';
      }
      return 'ingreso_extra';
    }

    if (
      texto.includes('ahorro') ||
      texto.includes('reserva') ||
      texto.includes('emergencia') ||
      texto.includes('colchón')
    ) {
      return 'ahorro_fijo';
    }
    if (
      texto.includes('inversi') ||
      texto.includes('fintual') ||
      texto.includes('apv') ||
      texto.includes('etf') ||
      texto.includes('fondo')
    ) {
      return 'inversion_fija';
    }
    if (
      texto.includes('arriendo') ||
      texto.includes('dividendo') ||
      texto.includes('alquiler') ||
      texto.includes('hipoteca')
    ) {
      return 'vivienda_fija';
    }
    if (
      texto.includes('supermercado') ||
      texto.includes('alimenta') ||
      texto.includes('comida')
    ) {
      return 'alimentacion';
    }
    if (
      texto.includes('transporte') ||
      texto.includes('bencina') ||
      texto.includes('metro') ||
      texto.includes('uber')
    ) {
      return 'transporte';
    }
    if (
      texto.includes('suscrip') ||
      texto.includes('streaming') ||
      texto.includes('netflix') ||
      texto.includes('spotify')
    ) {
      return 'suscripciones';
    }
    if (
      texto.includes('luz') ||
      texto.includes('agua') ||
      texto.includes('internet') ||
      texto.includes('gastos comunes')
    ) {
      return 'servicios_basicos';
    }
    if (
      texto.includes('deuda') ||
      texto.includes('cuota') ||
      texto.includes('crédito') ||
      texto.includes('credito') ||
      texto.includes('tarjeta') ||
      texto.includes('préstamo') ||
      texto.includes('prestamo')
    ) {
      return 'deudas_cuotas';
    }
    if (
      texto.includes('salud') ||
      texto.includes('isapre') ||
      texto.includes('fonasa') ||
      texto.includes('seguro') ||
      texto.includes('médic') ||
      texto.includes('medic')
    ) {
      return 'salud_seguros';
    }
    if (
      texto.includes('educa') ||
      texto.includes('universidad') ||
      texto.includes('curso') ||
      texto.includes('colegio') ||
      texto.includes('instituto')
    ) {
      return 'educacion';
    }
    if (
      texto.includes('gusto') ||
      texto.includes('ocio') ||
      texto.includes('salida') ||
      texto.includes('entreten') ||
      texto.includes('restauran')
    ) {
      return 'gustos_ocio';
    }
    if (
      texto.includes('compromiso') ||
      texto.includes('pensión') ||
      texto.includes('pension') ||
      texto.includes('aporte')
    ) {
      return 'compromisos';
    }

    return 'otro_gasto';
  }

  esCategoriaAhorro(categoria: CategoriaPresupuesto): boolean {
    if (categoria.tipo !== 'resta') return false;
    const clasificacion = this.obtenerClasificacionEfectiva(categoria);
    return clasificacion === 'ahorro_fijo' || clasificacion === 'inversion_fija';
  }

  alternarOcultarGanancias(): void {
    this.ocultarGanancias.update((actual) => !actual);
    this.guardarPrivacidad();
    this.notificacion.mostrarInfo(
      this.ocultarGanancias() ? 'Ganancias ocultas' : 'Ganancias visibles',
    );
  }

  alternarOcultarGastos(): void {
    this.ocultarGastos.update((actual) => !actual);
    this.guardarPrivacidad();
    this.notificacion.mostrarInfo(this.ocultarGastos() ? 'Gastos ocultos' : 'Gastos visibles');
  }

  alternarOcultarAhorro(): void {
    this.ocultarAhorro.update((actual) => !actual);
    this.guardarPrivacidad();
    this.notificacion.mostrarInfo(this.ocultarAhorro() ? 'Ahorro oculto' : 'Ahorro visible');
  }

  seleccionarPersona(personaId: string): Observable<boolean> {
    const objetivo = this.personas().find((p) => p.id === personaId);
    return this.ejecutarMutacion(
      (actual) => {
        const existe = actual.personas.some((p) => p.id === personaId);
        if (!existe) {
          throw new Error('La persona seleccionada no existe.');
        }
        return {
          ...actual,
          personaActivaId: personaId,
        };
      },
      objetivo ? `Billetera de ${objetivo.nombre}` : 'Perfil seleccionado',
      'Vista mensual actualizada.',
      'info',
    );
  }

  agregarPersona(
    nombre: string,
    edad?: number,
    contexto?: ContextoFinancieroPersona,
  ): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const limpio = nombre.trim();
        if (!limpio) {
          throw new Error('Ingresa un nombre válido para la persona.');
        }

        let edadValidada: number | undefined;
        if (edad !== undefined) {
          const redondeada = Math.round(edad);
          if (!Number.isFinite(edad) || redondeada < 1 || redondeada > 120) {
            throw new Error('Ingresa una edad válida entre 1 y 120 años.');
          }
          edadValidada = redondeada;
        }

        const contextoLimpio = this.normalizarContextoPersona(contexto);

        const nuevaPersona: PersonaPresupuesto = {
          id: this.generarId('per'),
          nombre: limpio,
          edad: edadValidada,
          iniciales: this.obtenerIniciales(limpio),
          colorIdentidad:
            COLORES_IDENTIDAD_PERSONAS[
              actual.personas.length % COLORES_IDENTIDAD_PERSONAS.length
            ],
          ...contextoLimpio,
        };

        return {
          ...actual,
          personas: [...actual.personas, nuevaPersona],
          personaActivaId: nuevaPersona.id,
        };
      },
      'Persona agregada',
      `Se creó el perfil mensual de ${nombre.trim()}.`,
    );
  }

  actualizarPersona(
    personaId: string,
    cambios: { nombre: string; edad?: number } & ContextoFinancieroPersona,
  ): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const limpio = cambios.nombre.trim();
        if (!limpio) {
          throw new Error('El nombre no puede quedar vacío.');
        }

        let edadValidada: number | undefined;
        if (cambios.edad !== undefined) {
          const redondeada = Math.round(cambios.edad);
          if (!Number.isFinite(cambios.edad) || redondeada < 1 || redondeada > 120) {
            throw new Error('Ingresa una edad válida entre 1 y 120 años.');
          }
          edadValidada = redondeada;
        }

        const contextoLimpio = this.normalizarContextoPersona(cambios);

        return {
          ...actual,
          personas: actual.personas.map((p) =>
            p.id === personaId
              ? {
                  ...p,
                  nombre: limpio,
                  edad: edadValidada !== undefined ? edadValidada : p.edad,
                  iniciales: this.obtenerIniciales(limpio),
                  situacionVivienda: contextoLimpio.situacionVivienda,
                  objetivoPrincipal: contextoLimpio.objetivoPrincipal,
                  perfilRiesgo: contextoLimpio.perfilRiesgo,
                  contextoPersonal: contextoLimpio.contextoPersonal,
                }
              : p,
          ),
        };
      },
      'Perfil actualizado',
      `Se guardaron los datos de ${cambios.nombre.trim()}.`,
      'exito',
    );
  }

  private normalizarContextoPersona(
    contexto?: ContextoFinancieroPersona,
  ): ContextoFinancieroPersona {
    if (!contexto) return {};
    const situacionVivienda = contexto.situacionVivienda?.trim() || undefined;
    const objetivoPrincipal = contexto.objetivoPrincipal?.trim() || undefined;
    const perfilRiesgo = contexto.perfilRiesgo || undefined;
    const contextoPersonal = contexto.contextoPersonal?.trim() || undefined;
    return {
      ...(situacionVivienda ? { situacionVivienda } : {}),
      ...(objetivoPrincipal ? { objetivoPrincipal } : {}),
      ...(perfilRiesgo ? { perfilRiesgo } : {}),
      ...(contextoPersonal ? { contextoPersonal } : {}),
    };
  }

  eliminarPersona(personaId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const restantes = actual.personas.filter((p) => p.id !== personaId);
        const nuevaActiva =
          actual.personaActivaId === personaId ? (restantes[0]?.id ?? '') : actual.personaActivaId;

        return {
          ...actual,
          personas: restantes,
          personaActivaId: nuevaActiva,
          categorias: actual.categorias.filter((c) => c.personaId !== personaId),
          proyeccionesAhorro: actual.proyeccionesAhorro?.filter(
            (pr) => pr.personaId !== personaId,
          ),
          cuentasAhorro: actual.cuentasAhorro?.filter((c) => c.personaId !== personaId),
        };
      },
      'Perfil eliminado',
      'Se removió el perfil y sus categorías asociadas.',
      'exito',
    );
  }

  agregarCategoria(datos: {
    personaId: string;
    nombre: string;
    tipo: TipoCategoria;
    clasificacion?: ClasificacionCategoria;
    monto: number;
    color: string;
  }): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const limpio = datos.nombre.trim();
        if (!limpio) {
          throw new Error('El nombre de la categoría es obligatorio.');
        }
        if (!Number.isFinite(datos.monto) || datos.monto < 0) {
          throw new Error('Ingresa un monto mensual válido mayor o igual a cero.');
        }

        const clasificacionResuelta: ClasificacionCategoria =
          datos.clasificacion ?? (datos.tipo === 'suma' ? 'sueldo_fijo' : 'otro_gasto');

        const nueva: CategoriaPresupuesto = {
          id: this.generarId('cat'),
          personaId: datos.personaId,
          nombre: limpio,
          tipo: datos.tipo,
          clasificacion: clasificacionResuelta,
          monto: Math.round(datos.monto * 100) / 100,
          color: datos.color || (datos.tipo === 'suma' ? '#16a34a' : '#dc2626'),
          activa: true,
        };

        return {
          ...actual,
          categorias: [...actual.categorias, nueva],
        };
      },
      'Categoría agregada',
      `"${datos.nombre.trim()}" se integró a tu balance mensual.`,
    );
  }

  actualizarCategoria(
    categoriaId: string,
    cambios: Partial<
      Pick<CategoriaPresupuesto, 'nombre' | 'tipo' | 'clasificacion' | 'monto' | 'color' | 'activa'>
    >,
  ): Observable<boolean> {
    const soloActiva = cambios.activa !== undefined && Object.keys(cambios).length === 1;
    const tituloToast = soloActiva
      ? cambios.activa
        ? 'Categoría activada'
        : 'Categoría pausada'
      : 'Categoría actualizada';
    const tipoToast: TipoNotificacion = 'exito';

    return this.ejecutarMutacion(
      (actual) => {
        if (cambios.nombre !== undefined && !cambios.nombre.trim()) {
          throw new Error('El nombre de la categoría no puede estar vacío.');
        }
        if (
          cambios.monto !== undefined &&
          (!Number.isFinite(cambios.monto) || cambios.monto < 0)
        ) {
          throw new Error('Ingresa un monto válido mayor o igual a cero.');
        }

        return {
          ...actual,
          categorias: actual.categorias.map((cat) =>
            cat.id === categoriaId
              ? {
                  ...cat,
                  ...cambios,
                  nombre: cambios.nombre !== undefined ? cambios.nombre.trim() : cat.nombre,
                  monto:
                    cambios.monto !== undefined
                      ? Math.round(cambios.monto * 100) / 100
                      : cat.monto,
                }
              : cat,
          ),
        };
      },
      tituloToast,
      undefined,
      tipoToast,
    );
  }

  reclasificarCategoriasMasivo(
    cambios: CambioClasificacionCategoria[],
  ): Observable<boolean> {
    if (cambios.length === 0) {
      return of(false);
    }

    const mapaCambios = new Map(cambios.map((c) => [c.categoriaId, c]));
    const cantidad = mapaCambios.size;

    return this.ejecutarMutacion(
      (actual) => ({
        ...actual,
        categorias: actual.categorias.map((cat) => {
          const cambio = mapaCambios.get(cat.id);
          if (!cambio) return cat;
          return {
            ...cat,
            tipo: cambio.tipo,
            clasificacion: cambio.clasificacion,
          };
        }),
      }),
      'Categorías recatalogadas',
      `Se actualizaron ${cantidad} ${cantidad === 1 ? 'categoría' : 'categorías'} correctamente.`,
      'exito',
    );
  }

  eliminarCategoria(categoriaId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => ({
        ...actual,
        categorias: actual.categorias.filter((c) => c.id !== categoriaId),
        proyeccionesAhorro: actual.proyeccionesAhorro?.map((pr) => ({
          ...pr,
          categoriaIds: pr.categoriaIds.filter((id) => id !== categoriaId),
        })),
        personas: actual.personas.map((p) =>
          p.categoriaIdsAhorroAcumulado
            ? {
                ...p,
                categoriaIdsAhorroAcumulado: p.categoriaIdsAhorroAcumulado.filter(
                  (id) => id !== categoriaId,
                ),
              }
            : p,
        ),
      }),
      'Categoría eliminada',
      'El balance se recalculó automáticamente.',
      'exito',
    );
  }

  regenerarColoresCategorias(personaId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const categoriasPersona = actual.categorias.filter((c) => c.personaId === personaId);
        if (categoriasPersona.length === 0) {
          throw new Error('Agrega al menos una categoría para regenerar sus colores.');
        }

        const asignados: string[] = [];
        const mapaColores = new Map<string, string>();
        for (const cat of categoriasPersona) {
          const nuevoColor = generarColorRgbAleatorio([...asignados, cat.color]);
          asignados.push(nuevoColor);
          mapaColores.set(cat.id, nuevoColor);
        }

        return {
          ...actual,
          categorias: actual.categorias.map((cat) =>
            mapaColores.has(cat.id)
              ? { ...cat, color: mapaColores.get(cat.id)! }
              : cat,
          ),
        };
      },
      'Colores regenerados',
      'Se asignaron nuevos colores RGB a tus categorías.',
      'exito',
    );
  }

  agregarProyeccion(datos: {
    personaId: string;
    nombre: string;
    meses: number;
    categoriaIds: string[];
  }): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const limpio = datos.nombre.trim();
        if (!limpio) {
          throw new Error('Ingresa un nombre para identificar este cuadro de proyección.');
        }
        const mesesValidados = Math.max(1, Math.min(600, Math.round(datos.meses)));
        if (!Number.isFinite(mesesValidados) || mesesValidados < 1) {
          throw new Error('Ingresa un horizonte válido de al menos 1 mes.');
        }

        const nueva: ProyeccionAhorro = {
          id: this.generarId('proy'),
          personaId: datos.personaId,
          nombre: limpio,
          meses: mesesValidados,
          categoriaIds: [...new Set(datos.categoriaIds)],
        };

        const baseExistente = this.materializarProyeccionesSiFalta(actual);
        return {
          ...actual,
          proyeccionesAhorro: [...baseExistente, nueva],
        };
      },
      'Proyección agregada',
      `"${datos.nombre.trim()}" se sumó a tus proyecciones mensuales.`,
    );
  }

  actualizarProyeccion(
    proyeccionId: string,
    cambios: Partial<Pick<ProyeccionAhorro, 'nombre' | 'meses' | 'categoriaIds'>>,
    contextoInicial?: { personaId: string; nombre: string; meses: number; categoriaIds: string[] },
    notificar = true,
  ): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        if (cambios.nombre !== undefined && !cambios.nombre.trim()) {
          throw new Error('El nombre de la proyección no puede quedar vacío.');
        }
        if (cambios.meses !== undefined && (!Number.isFinite(cambios.meses) || cambios.meses < 1)) {
          throw new Error('Ingresa un número de meses igual o mayor a 1.');
        }

        const mesesLimpios =
          cambios.meses !== undefined
            ? Math.max(1, Math.min(600, Math.round(cambios.meses)))
            : undefined;

        if (proyeccionId === '__auto__' && contextoInicial) {
          const nueva: ProyeccionAhorro = {
            id: this.generarId('proy'),
            personaId: contextoInicial.personaId,
            nombre: (cambios.nombre ?? contextoInicial.nombre).trim(),
            meses: mesesLimpios ?? Math.max(1, Math.min(600, Math.round(contextoInicial.meses))),
            categoriaIds: [...new Set(cambios.categoriaIds ?? contextoInicial.categoriaIds)],
          };
          const existentes = actual.proyeccionesAhorro ?? [];
          return {
            ...actual,
            proyeccionesAhorro: [...existentes, nueva],
          };
        }

        const lista = actual.proyeccionesAhorro ?? [];
        return {
          ...actual,
          proyeccionesAhorro: lista.map((pr) =>
            pr.id === proyeccionId
              ? {
                  ...pr,
                  nombre: cambios.nombre !== undefined ? cambios.nombre.trim() : pr.nombre,
                  meses: mesesLimpios !== undefined ? mesesLimpios : pr.meses,
                  categoriaIds:
                    cambios.categoriaIds !== undefined
                      ? [...new Set(cambios.categoriaIds)]
                      : pr.categoriaIds,
                }
              : pr,
          ),
        };
      },
      notificar ? 'Proyección actualizada' : undefined,
      undefined,
      'exito',
    );
  }

  eliminarProyeccion(proyeccionId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        if (proyeccionId === '__auto__') {
          return {
            ...actual,
            proyeccionesAhorro: actual.proyeccionesAhorro ?? [],
          };
        }
        return {
          ...actual,
          proyeccionesAhorro: (actual.proyeccionesAhorro ?? []).filter((p) => p.id !== proyeccionId),
        };
      },
      'Proyección eliminada',
      undefined,
      'exito',
    );
  }

  calcularRendimientoMensualCuenta(
    cuenta: Pick<CuentaAhorro, 'monto' | 'tasaAnual'>,
  ): number {
    const tasa = cuenta.tasaAnual ?? 0;
    if (!Number.isFinite(tasa) || tasa <= 0 || !Number.isFinite(cuenta.monto) || cuenta.monto <= 0) {
      return 0;
    }
    return Math.round((cuenta.monto * (tasa / 100)) / 12);
  }

  agregarCuentaAhorro(datos: {
    personaId: string;
    nombre: string;
    monto: number;
    tasaAnual?: number;
  }): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const limpio = datos.nombre.trim();
        if (!limpio) {
          throw new Error('Ingresa el nombre de la cuenta (ej. Mach, Fintual, Cuenta 2).');
        }
        if (!Number.isFinite(datos.monto) || datos.monto < 0) {
          throw new Error('Ingresa un monto válido igual o mayor a cero.');
        }
        const tasa = datos.tasaAnual ?? 0;
        if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1000) {
          throw new Error('Ingresa una tasa anual válida entre 0% y 1000%.');
        }

        const nueva: CuentaAhorro = {
          id: this.generarId('cta'),
          personaId: datos.personaId,
          nombre: limpio,
          monto: Math.round(datos.monto * 100) / 100,
          tasaAnual: tasa > 0 ? Math.round(tasa * 100) / 100 : undefined,
        };

        return {
          ...actual,
          cuentasAhorro: [...(actual.cuentasAhorro ?? []), nueva],
        };
      },
      'Cuenta agregada',
      `"${datos.nombre.trim()}" se sumó a tu ahorro acumulado.`,
    );
  }

  actualizarCuentaAhorro(
    cuentaId: string,
    cambios: Partial<Pick<CuentaAhorro, 'nombre' | 'monto' | 'tasaAnual'>>,
    notificar = true,
  ): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        if (cambios.nombre !== undefined && !cambios.nombre.trim()) {
          throw new Error('El nombre de la cuenta no puede quedar vacío.');
        }
        if (cambios.monto !== undefined && (!Number.isFinite(cambios.monto) || cambios.monto < 0)) {
          throw new Error('Ingresa un saldo válido igual o mayor a cero.');
        }
        if (
          cambios.tasaAnual !== undefined &&
          (!Number.isFinite(cambios.tasaAnual) || cambios.tasaAnual < 0 || cambios.tasaAnual > 1000)
        ) {
          throw new Error('Ingresa una tasa anual válida entre 0% y 1000%.');
        }

        return {
          ...actual,
          cuentasAhorro: (actual.cuentasAhorro ?? []).map((cta) => {
            if (cta.id !== cuentaId) return cta;
            const tasaActualizada =
              cambios.tasaAnual !== undefined
                ? cambios.tasaAnual > 0
                  ? Math.round(cambios.tasaAnual * 100) / 100
                  : undefined
                : cta.tasaAnual;
            return {
              ...cta,
              nombre: cambios.nombre !== undefined ? cambios.nombre.trim() : cta.nombre,
              monto:
                cambios.monto !== undefined ? Math.round(cambios.monto * 100) / 100 : cta.monto,
              tasaAnual: tasaActualizada,
            };
          }),
        };
      },
      notificar ? 'Cuenta actualizada' : undefined,
      undefined,
      'exito',
    );
  }

  eliminarCuentaAhorro(cuentaId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => ({
        ...actual,
        cuentasAhorro: (actual.cuentasAhorro ?? []).filter((c) => c.id !== cuentaId),
      }),
      'Cuenta eliminada',
      undefined,
      'exito',
    );
  }

  alternarCategoriaAhorroAcumulado(personaId: string, categoriaId: string): Observable<boolean> {
    return this.ejecutarMutacion(
      (actual) => {
        const persona = actual.personas.find((p) => p.id === personaId);
        if (!persona) {
          throw new Error('No se encontró el perfil seleccionado.');
        }

        const resumen = this.calcularResumenPersona(persona);
        const idsDisponibles = resumen.desgloseAhorroFijo.map((c) => c.id);
        const actuales =
          persona.categoriaIdsAhorroAcumulado !== undefined
            ? persona.categoriaIdsAhorroAcumulado.filter((id) => idsDisponibles.includes(id))
            : idsDisponibles;

        const yaIncluida = actuales.includes(categoriaId);
        const siguientes = yaIncluida
          ? actuales.filter((id) => id !== categoriaId)
          : [...actuales, categoriaId];

        return {
          ...actual,
          personas: actual.personas.map((p) =>
            p.id === personaId ? { ...p, categoriaIdsAhorroAcumulado: siguientes } : p,
          ),
        };
      },
      'Proyección de ahorro actualizada',
      'Se ajustaron las categorías consideradas a 12 meses.',
      'exito',
    );
  }

  private calcularAhorroAcumuladoProyectado(
    persona: PersonaPresupuesto,
    resumen: ResumenPersona,
  ): AhorroAcumuladoProyectado {
    const todas = resumen.desgloseAhorroFijo;
    const usaDefecto = persona.categoriaIdsAhorroAcumulado === undefined;
    const incluidas = usaDefecto
      ? todas
      : todas.filter((c) => persona.categoriaIdsAhorroAcumulado!.includes(c.id));

    const montoMensualSeleccionado =
      Math.round(incluidas.reduce((acum, c) => acum + c.monto, 0) * 100) / 100;
    const proyeccion12Meses = Math.round(montoMensualSeleccionado * 12 * 100) / 100;
    const totalCuentas = (this.estado().cuentasAhorro ?? [])
      .filter((c) => c.personaId === persona.id)
      .reduce((acum, c) => acum + c.monto, 0);

    return {
      montoMensualSeleccionado,
      proyeccion12Meses,
      totalEn12Meses: Math.round((totalCuentas + proyeccion12Meses) * 100) / 100,
      categoriasIncluidas: incluidas,
      todasCategoriasAhorro: todas,
      usaTodasPorDefecto: usaDefecto,
    };
  }

  exportarRespaldoJson(personaId?: string): Observable<string | null> {
    return defer(() => {
      const actual = this.estado();
      if (personaId) {
        const persona = actual.personas.find((p) => p.id === personaId);
        if (!persona) {
          throw new Error('No se encontró el perfil seleccionado para exportar.');
        }

        const estadoPersona: EstadoPresupuesto = {
          personas: [persona],
          personaActivaId: persona.id,
          categorias: actual.categorias.filter((c) => c.personaId === persona.id),
          ...(actual.proyeccionesAhorro !== undefined
            ? {
                proyeccionesAhorro: actual.proyeccionesAhorro.filter(
                  (p) => p.personaId === persona.id,
                ),
              }
            : {}),
          ...(actual.cuentasAhorro !== undefined
            ? {
                cuentasAhorro: actual.cuentasAhorro.filter((c) => c.personaId === persona.id),
              }
            : {}),
        };

        const analisisPersona = this.servicioGemini.exportarHistorial(persona.id);
        const respaldoPersona = {
          ...estadoPersona,
          ...(Object.keys(analisisPersona).length > 0 ? { analisisIa: analisisPersona } : {}),
        };

        const contenidoPersona = JSON.stringify(respaldoPersona, null, 2);
        const slugNombre = this.normalizarNombreArchivo(persona.nombre) || 'persona';
        this.descargarArchivoJson(contenidoPersona, `presupuesto-${slugNombre}-cuadra.json`);
        this.notificacion.mostrarExito(
          `Respaldo de ${persona.nombre} descargado`,
          `Se guardó el presupuesto de ${persona.nombre} en un archivo JSON.`,
        );
        return of(contenidoPersona);
      }

      const analisisGlobal = this.servicioGemini.exportarHistorial();
      const respaldoGlobal = {
        ...actual,
        ...(Object.keys(analisisGlobal).length > 0 ? { analisisIa: analisisGlobal } : {}),
      };

      const contenido = JSON.stringify(respaldoGlobal, null, 2);
      this.descargarArchivoJson(contenido, 'presupuesto-mensual-cuadra.json');
      this.notificacion.mostrarExito(
        'Respaldo global descargado',
        'Tu presupuesto mensual se guardó en un archivo JSON.',
      );
      return of(contenido);
    }).pipe(
      catchError((error: unknown) => {
        const detalle =
          error instanceof Error ? error.message : 'Intenta nuevamente desde tu navegador.';
        this.notificacion.mostrarError('No se pudo exportar el respaldo', detalle);
        return of(null);
      }),
    );
  }

  importarRespaldoJson(textoJson: string): Observable<boolean> {
    return this.ejecutarMutacion(
      () => {
        const parseado = this.parsearRespaldoJson(textoJson);
        const crudo = JSON.parse(textoJson) as { analisisIa?: unknown };
        this.servicioGemini.reemplazarHistorial(crudo.analisisIa);

        return {
          personas: parseado.personas,
          personaActivaId: parseado.personas.some((p) => p.id === parseado.personaActivaId)
            ? parseado.personaActivaId
            : (parseado.personas[0]?.id ?? ''),
          categorias: parseado.categorias,
          proyeccionesAhorro: Array.isArray(parseado.proyeccionesAhorro)
            ? parseado.proyeccionesAhorro
            : undefined,
          cuentasAhorro: Array.isArray(parseado.cuentasAhorro)
            ? parseado.cuentasAhorro
            : [],
        };
      },
      'Respaldo global importado',
      'Se restauraron tus perfiles, categorías, cuentas y proyecciones.',
    );
  }

  importarRespaldoPersonaJson(textoJson: string, personaDestinoId?: string): Observable<boolean> {
    let nombreImportado = '';
    const esReemplazo = Boolean(
      personaDestinoId && this.estado().personas.some((p) => p.id === personaDestinoId),
    );

    return defer(() => {
      const parseado = this.parsearRespaldoJson(textoJson);
      if (parseado.personas.length === 0) {
        throw new Error('El archivo no contiene ningún perfil para importar.');
      }
      if (parseado.personas.length > 1) {
        throw new Error(
          'El archivo contiene múltiples perfiles. Usa la importación global para restaurarlo completo.',
        );
      }

      const personaOrigen = parseado.personas[0];
      nombreImportado = personaOrigen.nombre;
      const actual = this.estado();
      const reemplazaExistente = Boolean(
        personaDestinoId && actual.personas.some((p) => p.id === personaDestinoId),
      );
      const nuevoPersonaId =
        reemplazaExistente && personaDestinoId ? personaDestinoId : this.generarId('per');

      const mapaCategoriaIds = new Map<string, string>();
      const categoriasOrigen = parseado.categorias.filter((c) => c.personaId === personaOrigen.id);
      const categoriasNormalizadas: CategoriaPresupuesto[] = categoriasOrigen.map((c) => {
        const nuevoCatId = this.generarId('cat');
        mapaCategoriaIds.set(c.id, nuevoCatId);
        return {
          ...c,
          id: nuevoCatId,
          personaId: nuevoPersonaId,
        };
      });

      const cuentasOrigen = Array.isArray(parseado.cuentasAhorro)
        ? parseado.cuentasAhorro.filter((c) => c.personaId === personaOrigen.id)
        : [];
      const cuentasNormalizadas: CuentaAhorro[] = cuentasOrigen.map((c) => ({
        ...c,
        id: this.generarId('cta'),
        personaId: nuevoPersonaId,
      }));

      const proyeccionesOrigen = Array.isArray(parseado.proyeccionesAhorro)
        ? parseado.proyeccionesAhorro.filter((p) => p.personaId === personaOrigen.id)
        : [];
      const proyeccionesNormalizadas: ProyeccionAhorro[] = proyeccionesOrigen.map((p) => ({
        ...p,
        id: this.generarId('proy'),
        personaId: nuevoPersonaId,
        categoriaIds: p.categoriaIds
          .map((id) => mapaCategoriaIds.get(id))
          .filter((id): id is string => Boolean(id)),
      }));

      const categoriaIdsAhorro = Array.isArray(personaOrigen.categoriaIdsAhorroAcumulado)
        ? personaOrigen.categoriaIdsAhorroAcumulado
            .map((id) => mapaCategoriaIds.get(id))
            .filter((id): id is string => Boolean(id))
        : undefined;

      const personaNormalizada: PersonaPresupuesto = {
        ...personaOrigen,
        id: nuevoPersonaId,
        ...(categoriaIdsAhorro !== undefined
          ? { categoriaIdsAhorroAcumulado: categoriaIdsAhorro }
          : {}),
      };

      const personasActualizadas = reemplazaExistente
        ? actual.personas.map((p) => (p.id === nuevoPersonaId ? personaNormalizada : p))
        : [...actual.personas, personaNormalizada];

      const categoriasBase = reemplazaExistente
        ? actual.categorias.filter((c) => c.personaId !== nuevoPersonaId)
        : actual.categorias;

      const cuentasBase = reemplazaExistente
        ? (actual.cuentasAhorro ?? []).filter((c) => c.personaId !== nuevoPersonaId)
        : (actual.cuentasAhorro ?? []);

      const debeManejarProyecciones =
        actual.proyeccionesAhorro !== undefined || proyeccionesNormalizadas.length > 0;
      const proyeccionesBase = debeManejarProyecciones
        ? this.materializarProyeccionesSiFalta(actual).filter(
            (p) => !reemplazaExistente || p.personaId !== nuevoPersonaId,
          )
        : undefined;

      const siguiente: EstadoPresupuesto = {
        personas: personasActualizadas,
        personaActivaId: nuevoPersonaId,
        categorias: [...categoriasBase, ...categoriasNormalizadas],
        ...(proyeccionesBase !== undefined
          ? { proyeccionesAhorro: [...proyeccionesBase, ...proyeccionesNormalizadas] }
          : {}),
        cuentasAhorro: [...cuentasBase, ...cuentasNormalizadas],
      };

      this.guardarEnStorage(siguiente);
      this.estado.set(siguiente);

      const crudo = JSON.parse(textoJson) as { analisisIa?: unknown };
      this.servicioGemini.importarHistorialPersona(
        crudo.analisisIa,
        nuevoPersonaId,
        mapaCategoriaIds,
      );

      this.notificacion.mostrarExito(
        esReemplazo ? `Perfil de ${nombreImportado} actualizado` : `Perfil de ${nombreImportado} importado`,
        esReemplazo
          ? `Se reemplazaron los datos de ${nombreImportado} sin afectar otros perfiles.`
          : `Se agregó ${nombreImportado} con sus categorías, cuentas y proyecciones.`,
      );
      return of(true);
    }).pipe(
      catchError((error: unknown) => {
        const detalle =
          error instanceof Error ? error.message : 'Ocurrió un error al importar el perfil.';
        this.notificacion.mostrarError('No se pudo importar el perfil', detalle);
        return of(false);
      }),
    );
  }

  private parsearRespaldoJson(textoJson: string): EstadoPresupuesto {
    const parseado = JSON.parse(textoJson) as EstadoPresupuesto;
    if (
      !parseado ||
      !Array.isArray(parseado.personas) ||
      !Array.isArray(parseado.categorias)
    ) {
      throw new Error('El archivo no tiene el formato de presupuesto esperado.');
    }
    return parseado;
  }

  private descargarArchivoJson(contenido: string, nombreArchivo: string): void {
    const blob = new Blob([contenido], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  private normalizarNombreArchivo(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private ejecutarMutacion(
    transformador: (actual: EstadoPresupuesto) => EstadoPresupuesto,
    titulo?: string,
    mensaje?: string,
    tipoNotificacion: TipoNotificacion = 'exito',
  ): Observable<boolean> {
    return defer(() => {
      const actual = this.estado();
      const siguiente = transformador(actual);
      this.guardarEnStorage(siguiente);
      this.estado.set(siguiente);

      if (titulo) {
        this.emitirNotificacion(tipoNotificacion, titulo, mensaje);
      }
      return of(true);
    }).pipe(
      catchError((error: unknown) => {
        const detalle =
          error instanceof Error ? error.message : 'Ocurrió un error al guardar los cambios.';
        this.notificacion.mostrarError('No se pudo completar la acción', detalle);
        return of(false);
      }),
    );
  }

  private emitirNotificacion(tipo: TipoNotificacion, titulo: string, mensaje?: string): void {
    switch (tipo) {
      case 'advertencia':
        this.notificacion.mostrarAdvertencia(titulo, mensaje);
        break;
      case 'info':
        this.notificacion.mostrarInfo(titulo, mensaje);
        break;
      case 'error':
        this.notificacion.mostrarError(titulo, mensaje);
        break;
      default:
        this.notificacion.mostrarExito(titulo, mensaje);
        break;
    }
  }

  private calcularResumenPersona(persona: PersonaPresupuesto): ResumenPersona {
    const propias = this.categorias().filter((c) => c.personaId === persona.id && c.activa);
    const sumas = propias.filter((c) => c.tipo === 'suma');
    const restas = propias.filter((c) => c.tipo === 'resta');

    const cuentasConRendimiento = (this.estado().cuentasAhorro ?? [])
      .filter((c) => c.personaId === persona.id)
      .map((c) => ({
        cuenta: c,
        rendimientoMensual: this.calcularRendimientoMensualCuenta(c),
      }))
      .filter((item) => item.rendimientoMensual > 0);

    const totalInteresAhorroMensual =
      Math.round(
        cuentasConRendimiento.reduce((acum, item) => acum + item.rendimientoMensual, 0) * 100,
      ) / 100;

    const totalSumasCategorias = sumas.reduce((acum, c) => acum + c.monto, 0);
    const totalSumas = Math.round((totalSumasCategorias + totalInteresAhorroMensual) * 100) / 100;
    const totalRestas = Math.round(restas.reduce((acum, c) => acum + c.monto, 0) * 100) / 100;
    const categoriasAhorro = restas.filter((c) => this.esCategoriaAhorro(c));
    const categoriasGastosReales = restas.filter((c) => !this.esCategoriaAhorro(c));

    const totalAhorroFijo =
      Math.round(categoriasAhorro.reduce((acum, c) => acum + c.monto, 0) * 100) / 100;
    const totalGastosReales = Math.max(0, Math.round((totalRestas - totalAhorroFijo) * 100) / 100);
    const saldoDisponible = Math.round((totalSumas - totalRestas) * 100) / 100;

    const calcularPctGanancias = (monto: number): number =>
      totalSumas > 0 ? Math.round((monto / totalSumas) * 1000) / 10 : 0;

    const porcentajeGastado =
      totalSumas > 0 ? Math.min(999, Math.round((totalRestas / totalSumas) * 1000) / 10) : 0;
    const porcentajeGastosReales =
      totalSumas > 0
        ? Math.min(999, Math.round((totalGastosReales / totalSumas) * 1000) / 10)
        : 0;
    const porcentajeAhorro =
      totalSumas > 0 ? Math.min(999, Math.round((totalAhorroFijo / totalSumas) * 1000) / 10) : 0;
    const porcentajeLibre =
      totalSumas > 0 ? Math.round((saldoDisponible / totalSumas) * 1000) / 10 : 0;

    const distribucionSumas: ElementoDistribucion[] = [
      ...sumas.map((c) => {
        const pct = calcularPctGanancias(c.monto);
        return {
          id: c.id,
          nombre: c.nombre,
          monto: c.monto,
          porcentaje: pct,
          porcentajeGanancias: pct,
          color: c.color,
          esAhorro: false,
          clasificacion: this.obtenerClasificacionEfectiva(c),
        };
      }),
      ...cuentasConRendimiento.map((item) => {
        const pct = calcularPctGanancias(item.rendimientoMensual);
        return {
          id: `rend-${item.cuenta.id}`,
          nombre: `Rendimiento ${item.cuenta.nombre} (${item.cuenta.tasaAnual}% anual)`,
          monto: item.rendimientoMensual,
          porcentaje: pct,
          porcentajeGanancias: pct,
          color: '#0d9488',
          esAhorro: false,
          clasificacion: 'ingreso_extra' as ClasificacionCategoria,
        };
      }),
    ].sort((a, b) => b.monto - a.monto);

    const distribucionRestas: ElementoDistribucion[] = restas
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        monto: c.monto,
        porcentaje: totalRestas > 0 ? Math.round((c.monto / totalRestas) * 1000) / 10 : 0,
        porcentajeGanancias: calcularPctGanancias(c.monto),
        color: c.color,
        esAhorro: this.esCategoriaAhorro(c),
        clasificacion: this.obtenerClasificacionEfectiva(c),
      }))
      .sort((a, b) => b.monto - a.monto);

    const desgloseGastosReales: ElementoDistribucion[] = categoriasGastosReales
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        monto: c.monto,
        porcentaje:
          totalGastosReales > 0 ? Math.round((c.monto / totalGastosReales) * 1000) / 10 : 0,
        porcentajeGanancias: calcularPctGanancias(c.monto),
        color: c.color,
        esAhorro: false,
        clasificacion: this.obtenerClasificacionEfectiva(c),
      }))
      .sort((a, b) => b.monto - a.monto);

    const desgloseAhorroFijo: ElementoDistribucion[] = categoriasAhorro
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        monto: c.monto,
        porcentaje: totalAhorroFijo > 0 ? Math.round((c.monto / totalAhorroFijo) * 1000) / 10 : 0,
        porcentajeGanancias: calcularPctGanancias(c.monto),
        color: c.color,
        esAhorro: true,
        clasificacion: this.obtenerClasificacionEfectiva(c),
      }))
      .sort((a, b) => b.monto - a.monto);

    return {
      persona,
      totalSumas,
      totalInteresAhorroMensual,
      totalRestas,
      totalAhorroFijo,
      totalGastosReales,
      saldoDisponible,
      porcentajeGastado,
      porcentajeGastosReales,
      porcentajeAhorro,
      porcentajeLibre,
      ahorroProyectado6Meses: Math.round(totalAhorroFijo * 6 * 100) / 100,
      ahorroProyectado12Meses: Math.round(totalAhorroFijo * 12 * 100) / 100,
      ahorroProyectado24Meses: Math.round(totalAhorroFijo * 24 * 100) / 100,
      cantidadSumas: sumas.length + cuentasConRendimiento.length,
      cantidadRestas: restas.length,
      distribucionSumas,
      distribucionRestas,
      desgloseGastosReales,
      desgloseAhorroFijo,
    };
  }

  private cargarEstadoInicial(): EstadoPresupuesto {
    try {
      const guardado = localStorage.getItem(CLAVE_PRESUPUESTO_STORAGE);
      if (guardado) {
        const parseado = JSON.parse(guardado) as EstadoPresupuesto;
        if (Array.isArray(parseado.personas) && Array.isArray(parseado.categorias)) {
          return {
            personas: parseado.personas,
            personaActivaId: parseado.personas.some((p) => p.id === parseado.personaActivaId)
              ? parseado.personaActivaId
              : (parseado.personas[0]?.id ?? ''),
            categorias: parseado.categorias,
            proyeccionesAhorro: Array.isArray(parseado.proyeccionesAhorro)
              ? parseado.proyeccionesAhorro
              : undefined,
            cuentasAhorro: Array.isArray(parseado.cuentasAhorro)
              ? parseado.cuentasAhorro
              : [],
          };
        }
      }
    } catch {
      return this.crearEstadoVacio();
    }
    return this.crearEstadoVacio();
  }

  private guardarEnStorage(estado: EstadoPresupuesto): void {
    localStorage.setItem(CLAVE_PRESUPUESTO_STORAGE, JSON.stringify(estado));
  }

  private leerPrivacidadInicial(): {
    ocultarGanancias: boolean;
    ocultarGastos: boolean;
    ocultarAhorro: boolean;
  } {
    try {
      const guardado = localStorage.getItem(CLAVE_PRIVACIDAD_STORAGE);
      if (guardado) {
        const parseado = JSON.parse(guardado) as {
          ocultarGanancias?: unknown;
          ocultarGastos?: unknown;
          ocultarAhorro?: unknown;
        };
        return {
          ocultarGanancias: Boolean(parseado.ocultarGanancias),
          ocultarGastos: Boolean(parseado.ocultarGastos),
          ocultarAhorro: Boolean(parseado.ocultarAhorro),
        };
      }
    } catch {
      return { ocultarGanancias: false, ocultarGastos: false, ocultarAhorro: false };
    }
    return { ocultarGanancias: false, ocultarGastos: false, ocultarAhorro: false };
  }

  private guardarPrivacidad(): void {
    try {
      localStorage.setItem(
        CLAVE_PRIVACIDAD_STORAGE,
        JSON.stringify({
          ocultarGanancias: this.ocultarGanancias(),
          ocultarGastos: this.ocultarGastos(),
          ocultarAhorro: this.ocultarAhorro(),
        }),
      );
    } catch {
      // Ignorar si el almacenamiento está restringido
    }
  }

  private crearEstadoVacio(): EstadoPresupuesto {
    return {
      personas: [],
      personaActivaId: '',
      categorias: [],
    };
  }

  private calcularProyeccionesPersona(personaId: string): ProyeccionCalculada[] {
    const categoriasActivas = this.categorias().filter(
      (c) => c.personaId === personaId && c.activa,
    );
    const guardadas = this.estado().proyeccionesAhorro;

    if (guardadas === undefined) {
      const ahorros = categoriasActivas.filter((c) => this.esCategoriaAhorro(c));
      if (ahorros.length === 0) return [];
      return [
        this.evaluarProyeccion(
          {
            id: '__auto__',
            personaId,
            nombre: 'Proyección de ahorro fijo',
            meses: 12,
            categoriaIds: ahorros.map((c) => c.id),
          },
          categoriasActivas,
          true,
        ),
      ];
    }

    return guardadas
      .filter((p) => p.personaId === personaId)
      .map((p) => this.evaluarProyeccion(p, categoriasActivas, false));
  }

  private evaluarProyeccion(
    proyeccion: ProyeccionAhorro,
    categoriasActivas: CategoriaPresupuesto[],
    esAutomatica: boolean,
  ): ProyeccionCalculada {
    const incluidas = categoriasActivas.filter((c) => proyeccion.categoriaIds.includes(c.id));
    const montoMensual = Math.round(incluidas.reduce((acum, c) => acum + c.monto, 0) * 100) / 100;

    const categoriasIncluidas: ElementoDistribucion[] = incluidas
      .map((c) => ({
        id: c.id,
        nombre: c.nombre,
        monto: c.monto,
        porcentaje: montoMensual > 0 ? Math.round((c.monto / montoMensual) * 1000) / 10 : 0,
        porcentajeGanancias: 0,
        color: c.color,
        esAhorro: this.esCategoriaAhorro(c),
        clasificacion: this.obtenerClasificacionEfectiva(c),
      }))
      .sort((a, b) => b.monto - a.monto);

    return {
      id: proyeccion.id,
      nombre: proyeccion.nombre,
      meses: proyeccion.meses,
      categoriaIds: proyeccion.categoriaIds,
      esAutomatica,
      montoMensual,
      montoProyectado: Math.round(montoMensual * proyeccion.meses * 100) / 100,
      monto6Meses: Math.round(montoMensual * 6 * 100) / 100,
      monto12Meses: Math.round(montoMensual * 12 * 100) / 100,
      monto24Meses: Math.round(montoMensual * 24 * 100) / 100,
      categoriasIncluidas,
    };
  }

  private materializarProyeccionesSiFalta(actual: EstadoPresupuesto): ProyeccionAhorro[] {
    if (actual.proyeccionesAhorro !== undefined) {
      return actual.proyeccionesAhorro;
    }

    const base: ProyeccionAhorro[] = [];
    for (const persona of actual.personas) {
      const ahorros = actual.categorias.filter(
        (c) => c.personaId === persona.id && c.activa && this.esCategoriaAhorro(c),
      );
      if (ahorros.length > 0) {
        base.push({
          id: this.generarId('proy'),
          personaId: persona.id,
          nombre: 'Proyección de ahorro fijo',
          meses: 12,
          categoriaIds: ahorros.map((c) => c.id),
        });
      }
    }
    return base;
  }

  private obtenerIniciales(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return nombre.trim().slice(0, 2).toUpperCase();
  }

  private generarId(prefijo: string): string {
    return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }
}
