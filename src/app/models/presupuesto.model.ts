export type TipoCategoria = 'suma' | 'resta';

export type ClasificacionCategoria =
  | 'sueldo_fijo'
  | 'ingreso_extra'
  | 'ahorro_fijo'
  | 'inversion_fija'
  | 'vivienda_fija'
  | 'servicios_basicos'
  | 'transporte'
  | 'alimentacion'
  | 'suscripciones'
  | 'compromisos'
  | 'deudas_cuotas'
  | 'salud_seguros'
  | 'educacion'
  | 'gustos_ocio'
  | 'otro_gasto';

export interface PlantillaCategoriaFija {
  clave: ClasificacionCategoria;
  etiqueta: string;
  nombreSugerido: string;
  tipo: TipoCategoria;
  esAhorro: boolean;
  colorSugerido: string;
  descripcion: string;
}

export type PerfilRiesgoPersona = 'conservador' | 'moderado' | 'arriesgado';

export interface ContextoFinancieroPersona {
  situacionVivienda?: string;
  objetivoPrincipal?: string;
  perfilRiesgo?: PerfilRiesgoPersona;
  contextoPersonal?: string;
}

export interface PersonaPresupuesto extends ContextoFinancieroPersona {
  id: string;
  nombre: string;
  edad?: number;
  iniciales: string;
  colorIdentidad: string;
  categoriaIdsAhorroAcumulado?: string[];
}

export interface AhorroAcumuladoProyectado {
  montoMensualSeleccionado: number;
  proyeccion12Meses: number;
  totalEn12Meses: number;
  categoriasIncluidas: ElementoDistribucion[];
  todasCategoriasAhorro: ElementoDistribucion[];
  usaTodasPorDefecto: boolean;
}

export interface CategoriaPresupuesto {
  id: string;
  personaId: string;
  nombre: string;
  tipo: TipoCategoria;
  clasificacion?: ClasificacionCategoria;
  monto: number;
  color: string;
  activa: boolean;
}

export interface ProyeccionAhorro {
  id: string;
  personaId: string;
  nombre: string;
  meses: number;
  categoriaIds: string[];
}

export interface ProyeccionCalculada {
  id: string;
  nombre: string;
  meses: number;
  categoriaIds: string[];
  esAutomatica: boolean;
  montoMensual: number;
  montoProyectado: number;
  monto6Meses: number;
  monto12Meses: number;
  monto24Meses: number;
  categoriasIncluidas: ElementoDistribucion[];
}

export interface CuentaAhorro {
  id: string;
  personaId: string;
  nombre: string;
  monto: number;
  tasaAnual?: number;
}

export interface EstadoPresupuesto {
  personas: PersonaPresupuesto[];
  personaActivaId: string;
  categorias: CategoriaPresupuesto[];
  proyeccionesAhorro?: ProyeccionAhorro[];
  cuentasAhorro?: CuentaAhorro[];
}

export interface ElementoDistribucion {
  id: string;
  nombre: string;
  monto: number;
  porcentaje: number;
  porcentajeGanancias: number;
  color: string;
  esAhorro?: boolean;
  clasificacion?: ClasificacionCategoria;
}

export interface ResumenPersona {
  persona: PersonaPresupuesto;
  totalSumas: number;
  totalInteresAhorroMensual: number;
  totalRestas: number;
  totalAhorroFijo: number;
  totalGastosReales: number;
  saldoDisponible: number;
  porcentajeGastado: number;
  porcentajeGastosReales: number;
  porcentajeAhorro: number;
  porcentajeLibre: number;
  ahorroProyectado6Meses: number;
  ahorroProyectado12Meses: number;
  ahorroProyectado24Meses: number;
  cantidadSumas: number;
  cantidadRestas: number;
  distribucionSumas: ElementoDistribucion[];
  distribucionRestas: ElementoDistribucion[];
  desgloseGastosReales: ElementoDistribucion[];
  desgloseAhorroFijo: ElementoDistribucion[];
}
