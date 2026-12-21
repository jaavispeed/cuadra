import { Injectable, inject } from '@angular/core';
import type { jsPDF } from 'jspdf';
import { Observable, catchError, defer, from, map, of } from 'rxjs';
import {
  ClasificacionCategoria,
  CuentaAhorro,
  ElementoDistribucion,
  ProyeccionCalculada,
  ResumenPersona,
} from '../models/presupuesto.model';
import { NotificacionGlobalService } from './notificacion-global.service';
import { PresupuestoService } from './presupuesto.service';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const COLOR_FONDO: Rgb = { r: 245, g: 247, b: 250 };
const COLOR_SUPERFICIE: Rgb = { r: 255, g: 255, b: 255 };
const COLOR_FILA_SUAVE: Rgb = { r: 248, g: 250, b: 252 };
const COLOR_BORDE: Rgb = { r: 230, g: 234, b: 240 };
const COLOR_LINEA_SUAVE: Rgb = { r: 238, g: 242, b: 247 };
const COLOR_TEXTO: Rgb = { r: 22, g: 27, b: 34 };
const COLOR_MUTED: Rgb = { r: 87, g: 96, b: 106 };
const COLOR_PAUSADO: Rgb = { r: 140, g: 149, b: 160 };
const COLOR_ACENTO: Rgb = { r: 30, g: 98, b: 236 };
const COLOR_ACENTO_BG: Rgb = { r: 244, g: 248, b: 255 };
const COLOR_ACENTO_BORDE: Rgb = { r: 214, g: 228, b: 253 };
const COLOR_ACENTO_INK: Rgb = { r: 30, g: 98, b: 236 };
const COLOR_GANANCIA_BG: Rgb = { r: 244, g: 251, b: 247 };
const COLOR_GANANCIA_BORDE: Rgb = { r: 209, g: 237, b: 221 };
const COLOR_GANANCIA_INK: Rgb = { r: 17, g: 102, b: 60 };
const COLOR_GANANCIA_BAR: Rgb = { r: 21, g: 127, b: 75 };
const COLOR_GASTO_BG: Rgb = { r: 255, g: 246, b: 245 };
const COLOR_GASTO_BORDE: Rgb = { r: 249, g: 214, b: 212 };
const COLOR_GASTO_INK: Rgb = { r: 158, g: 28, b: 34 };
const COLOR_ALERTA: Rgb = { r: 196, g: 36, b: 42 };
const COLOR_BARRA_COMPROMETIDO: Rgb = { r: 203, g: 213, b: 225 };
const COLOR_PILL_BG: Rgb = { r: 241, g: 245, b: 249 };

const MARGEN_PAGINA = 12;
const ANCHO_UTIL = 210 - MARGEN_PAGINA * 2;
const GAP_COLUMNAS = 4.5;
const LIMITE_INFERIOR_PAGINA = 280;

@Injectable({ providedIn: 'root' })
export class ExportacionPdfService {
  private readonly presupuesto = inject(PresupuestoService);
  private readonly notificacion = inject(NotificacionGlobalService);

  exportarPdfPresupuesto(): Observable<boolean> {
    return defer(() => {
      const resumenActivo = this.presupuesto.resumenPersonaActiva();
      if (!resumenActivo) {
        throw new Error('Crea al menos una persona antes de exportar tu resumen.');
      }

      return from(this.generarYDescargarPdf(resumenActivo)).pipe(
        map((nombreArchivo) => {
          this.notificacion.mostrarExito(
            'Resumen exportado',
            `Se descargó "${nombreArchivo}" con el detalle de tu mes.`,
          );
          return true;
        }),
      );
    }).pipe(
      catchError((error: unknown) => {
        const detalle =
          error instanceof Error ? error.message : 'No se pudo generar el archivo PDF.';
        this.notificacion.mostrarError('Error al exportar PDF', detalle);
        return of(false);
      }),
    );
  }

  async generarBufferPdf(resumenActivo: ResumenPersona): Promise<Uint8Array> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const proyecciones =
      resumenActivo.persona.id === this.presupuesto.personaActiva()?.id
        ? this.presupuesto.proyeccionesPersonaActiva()
        : [];
    const cuentas =
      resumenActivo.persona.id === this.presupuesto.personaActiva()?.id
        ? this.presupuesto.cuentasAhorroPersonaActiva()
        : [];
    const pausadas = this.presupuesto
      .categorias()
      .filter((c) => c.personaId === resumenActivo.persona.id && !c.activa).length;

    let y = this.prepararLienzoPagina(doc, resumenActivo);
    y = this.dibujarMapaGanancias(doc, resumenActivo, MARGEN_PAGINA, y, ANCHO_UTIL);
    y += 4.5;

    const anchoIzq = 80;
    const anchoDer = ANCHO_UTIL - anchoIzq - GAP_COLUMNAS;
    const xIzq = MARGEN_PAGINA;
    const xDer = MARGEN_PAGINA + anchoIzq + GAP_COLUMNAS;

    const yInicioDesglose = y;
    let yIzq = this.dibujarTarjetaDesglose(
      doc,
      {
        titulo: 'Fuentes de ganancia',
        subtitulo: 'Base 100% de tus ingresos mensuales',
        totalTexto: this.presupuesto.formatearMonto(
          resumenActivo.totalSumas,
          resumenActivo.totalSumas > 0,
        ),
        colorTotal: COLOR_GANANCIA_BAR,
        elementos: resumenActivo.distribucionSumas,
        textoVacio: 'No tienes ganancias activas registradas.',
        modo: 'ingreso',
        totalSumas: resumenActivo.totalSumas,
      },
      xIzq,
      yInicioDesglose,
      anchoIzq,
    );
    yIzq += 4.5;

    const altoEstimadoAhorro = this.calcularAltoTarjetaDesglose(resumenActivo.desgloseAhorroFijo.length);
    if (yIzq + altoEstimadoAhorro > LIMITE_INFERIOR_PAGINA) {
      this.dibujarPiePagina(doc, pausadas);
      doc.addPage();
      yIzq = this.prepararLienzoPagina(doc, resumenActivo, true);
    }

    yIzq = this.dibujarTarjetaDesglose(
      doc,
      {
        titulo: 'Ahorro e inversión al detalle',
        subtitulo: `Representa el ${resumenActivo.porcentajeAhorro}% de tus ganancias`,
        totalTexto: this.presupuesto.formatearMonto(resumenActivo.totalAhorroFijo),
        colorTotal: COLOR_ACENTO,
        elementos: resumenActivo.desgloseAhorroFijo,
        textoVacio: 'No tienes ahorro o inversión fija activa.',
        modo: 'ahorro',
        totalSumas: resumenActivo.totalSumas,
      },
      xIzq,
      yIzq,
      anchoIzq,
    );

    const yDer = this.dibujarGastosPaginados(
      doc,
      resumenActivo,
      xDer,
      yInicioDesglose,
      anchoDer,
      pausadas,
    );

    const numeroPaginaIzq = doc.getNumberOfPages();
    let yInferior = Math.max(yIzq, yDer) + 4.5;
    if (yDer > yIzq && numeroPaginaIzq > 1 && yIzq > yDer) {
      yInferior = yIzq + 4.5;
    }

    if (cuentas.length > 0 || proyecciones.length > 0) {
      const altoCuentas = cuentas.length > 0 ? this.calcularAltoCuentas(cuentas) : 0;
      const altoProy = proyecciones.length > 0 ? this.calcularAltoProyecciones(proyecciones.length) : 0;
      const altoNecesario = Math.max(altoCuentas, altoProy);

      if (yInferior + altoNecesario > LIMITE_INFERIOR_PAGINA) {
        this.dibujarPiePagina(doc, pausadas);
        doc.addPage();
        yInferior = this.prepararLienzoPagina(doc, resumenActivo, true);
      }

      if (cuentas.length > 0 && proyecciones.length > 0) {
        this.dibujarAhorroCuentas(doc, cuentas, resumenActivo, xIzq, yInferior, anchoIzq);
        this.dibujarProyeccionesResumen(doc, proyecciones, xDer, yInferior, anchoDer);
      } else if (cuentas.length > 0) {
        this.dibujarAhorroCuentas(doc, cuentas, resumenActivo, MARGEN_PAGINA, yInferior, ANCHO_UTIL);
      } else {
        this.dibujarProyeccionesResumen(doc, proyecciones, MARGEN_PAGINA, yInferior, ANCHO_UTIL);
      }
    }

    this.dibujarPiePagina(doc, pausadas);

    const arrayBuffer = doc.output('arraybuffer');
    return new Uint8Array(arrayBuffer);
  }

  private async generarYDescargarPdf(resumenActivo: ResumenPersona): Promise<string> {
    const bytes = await this.generarBufferPdf(resumenActivo);
    const copiaSegura = new Uint8Array(bytes);
    const blob = new Blob([copiaSegura], { type: 'application/pdf' });

    const slugNombre = resumenActivo.persona.nombre
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const nombreArchivo = `resumen-${slugNombre || 'mensual'}-clp.pdf`;
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
    URL.revokeObjectURL(url);
    return nombreArchivo;
  }

  private prepararLienzoPagina(
    doc: jsPDF,
    resumen: ResumenPersona,
    esContinuacion = false,
  ): number {
    doc.setFillColor(COLOR_FONDO.r, COLOR_FONDO.g, COLOR_FONDO.b);
    doc.rect(0, 0, 210, 297, 'F');

    const yLogo = 10.5;
    doc.setFillColor(COLOR_ACENTO_BG.r, COLOR_ACENTO_BG.g, COLOR_ACENTO_BG.b);
    doc.roundedRect(MARGEN_PAGINA, yLogo, 7.5, 7.5, 2, 2, 'F');

    doc.setFillColor(COLOR_ACENTO.r, COLOR_ACENTO.g, COLOR_ACENTO.b);
    doc.roundedRect(MARGEN_PAGINA + 1.9, yLogo + 1.9, 1.7, 3.7, 0.8, 0.8, 'F');
    doc.circle(MARGEN_PAGINA + 4.9, yLogo + 4.7, 0.9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    doc.text(
      esContinuacion
        ? `Resumen financiero de ${resumen.persona.nombre} (continuación)`
        : `Resumen financiero de ${resumen.persona.nombre}`,
      MARGEN_PAGINA + 10,
      yLogo + 4,
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text(
      'Cuadra · Distribución porcentual sobre el 100% de tus ganancias mensuales',
      MARGEN_PAGINA + 10,
      yLogo + 7.4,
    );

    const fecha = new Intl.DateTimeFormat('es-CL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text(`Pesos chilenos (CLP) · Emisión ${fecha}`, 210 - MARGEN_PAGINA, yLogo + 4.2, {
      align: 'right',
    });

    return 22;
  }

  private dibujarMapaGanancias(
    doc: jsPDF,
    resumen: ResumenPersona,
    x: number,
    y: number,
    ancho: number,
  ): number {
    const alto = 46;
    this.dibujarTarjetaBento(doc, x, y, ancho, alto, 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    doc.text('Distribución del 100% de tus ganancias', x + 5.5, y + 7.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    const frase =
      resumen.totalSumas === 0
        ? 'Agrega al menos una fuente de ganancia para calcular los porcentajes.'
        : resumen.saldoDisponible >= 0
          ? `De tus ${this.presupuesto.formatearMonto(resumen.totalSumas)} (100%), destinas ${resumen.porcentajeGastosReales}% a gastos reales, ${resumen.porcentajeAhorro}% a ahorro fijo y conservas ${resumen.porcentajeLibre}% disponible libre.`
          : `Tus compromisos (${resumen.porcentajeGastado}% de ingresos) superan tus ganancias por ${this.presupuesto.formatearMonto(Math.abs(resumen.saldoDisponible))}.`;
    doc.text(this.ajustarTextoAncho(doc, frase, ancho - 11), x + 5.5, y + 12);

    // Barra visual proporcional de 3 tramos
    const xBarra = x + 5.5;
    const anchoBarra = ancho - 11;
    const yBarra = y + 15.2;
    doc.setFillColor(COLOR_LINEA_SUAVE.r, COLOR_LINEA_SUAVE.g, COLOR_LINEA_SUAVE.b);
    doc.roundedRect(xBarra, yBarra, anchoBarra, 2.3, 1.1, 1.1, 'F');

    if (resumen.totalSumas > 0 && resumen.saldoDisponible >= 0) {
      const pctGasto = Math.min(100, Math.max(0, resumen.porcentajeGastosReales));
      const pctAhorro = Math.min(100 - pctGasto, Math.max(0, resumen.porcentajeAhorro));
      const pctLibre = Math.max(0, 100 - pctGasto - pctAhorro);

      const wGasto = (pctGasto / 100) * anchoBarra;
      const wAhorro = (pctAhorro / 100) * anchoBarra;
      const wLibre = (pctLibre / 100) * anchoBarra;

      if (wGasto > 0.4) {
        doc.setFillColor(
          COLOR_BARRA_COMPROMETIDO.r,
          COLOR_BARRA_COMPROMETIDO.g,
          COLOR_BARRA_COMPROMETIDO.b,
        );
        doc.roundedRect(xBarra, yBarra, wGasto, 2.3, 1.1, 1.1, 'F');
      }
      if (wAhorro > 0.4) {
        doc.setFillColor(COLOR_ACENTO.r, COLOR_ACENTO.g, COLOR_ACENTO.b);
        doc.roundedRect(xBarra + wGasto, yBarra, wAhorro, 2.3, 0.8, 0.8, 'F');
      }
      if (wLibre > 0.4) {
        doc.setFillColor(COLOR_GANANCIA_BAR.r, COLOR_GANANCIA_BAR.g, COLOR_GANANCIA_BAR.b);
        doc.roundedRect(xBarra + wGasto + wAhorro, yBarra, wLibre, 2.3, 1.1, 1.1, 'F');
      }
    } else if (resumen.saldoDisponible < 0) {
      doc.setFillColor(COLOR_ALERTA.r, COLOR_ALERTA.g, COLOR_ALERTA.b);
      doc.roundedRect(xBarra, yBarra, anchoBarra, 2.3, 1.1, 1.1, 'F');
    }

    // Leyenda compacta
    const yLeg = y + 21.4;
    const leyendas: { texto: string; color: Rgb }[] = [
      { texto: `Gastos reales ${resumen.porcentajeGastosReales}%`, color: COLOR_BARRA_COMPROMETIDO },
      { texto: `Ahorro fijo ${resumen.porcentajeAhorro}%`, color: COLOR_ACENTO },
      {
        texto: `Disponible libre ${resumen.saldoDisponible >= 0 ? resumen.porcentajeLibre : 0}%`,
        color: COLOR_GANANCIA_BAR,
      },
    ];
    let xCursorLeg = xBarra;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    for (const item of leyendas) {
      doc.setFillColor(item.color.r, item.color.g, item.color.b);
      doc.circle(xCursorLeg + 1.2, yLeg - 0.8, 1, 'F');
      doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
      doc.text(item.texto, xCursorLeg + 3.4, yLeg);
      xCursorLeg += doc.getTextWidth(item.texto) + 9;
    }

    // 4 mini KPIs Bento en fila
    const gapKpi = 3;
    const anchoKpi = (ancho - 11 - gapKpi * 3) / 4;
    const yKpi = y + 24.5;
    const altoKpi = 17.5;

    this.dibujarMiniKpi(doc, {
      x: xBarra,
      y: yKpi,
      ancho: anchoKpi,
      alto: altoKpi,
      titulo: 'Ganancias',
      pill: resumen.totalSumas > 0 ? '100%' : '0%',
      monto: this.presupuesto.formatearMonto(resumen.totalSumas, resumen.totalSumas > 0),
      subtexto: `${resumen.cantidadSumas} ${resumen.cantidadSumas === 1 ? 'fuente activa' : 'fuentes activas'}`,
      bg: COLOR_GANANCIA_BG,
      borde: COLOR_GANANCIA_BORDE,
      ink: COLOR_GANANCIA_INK,
    });

    this.dibujarMiniKpi(doc, {
      x: xBarra + (anchoKpi + gapKpi),
      y: yKpi,
      ancho: anchoKpi,
      alto: altoKpi,
      titulo: 'Ahorro fijo',
      pill: `${resumen.porcentajeAhorro}%`,
      monto: this.presupuesto.formatearMonto(resumen.totalAhorroFijo),
      subtexto: `de tus ganancias · ${resumen.desgloseAhorroFijo.length} cat.`,
      bg: COLOR_ACENTO_BG,
      borde: COLOR_ACENTO_BORDE,
      ink: COLOR_ACENTO_INK,
    });

    this.dibujarMiniKpi(doc, {
      x: xBarra + (anchoKpi + gapKpi) * 2,
      y: yKpi,
      ancho: anchoKpi,
      alto: altoKpi,
      titulo: 'Gastos reales',
      pill: `${resumen.porcentajeGastosReales}%`,
      monto:
        resumen.totalGastosReales > 0
          ? `-${this.presupuesto.formatearMonto(resumen.totalGastosReales)}`
          : this.presupuesto.formatearMonto(0),
      subtexto: `de tus ganancias · ${resumen.desgloseGastosReales.length} cat.`,
      bg: COLOR_GASTO_BG,
      borde: COLOR_GASTO_BORDE,
      ink: COLOR_GASTO_INK,
    });

    this.dibujarMiniKpi(doc, {
      x: xBarra + (anchoKpi + gapKpi) * 3,
      y: yKpi,
      ancho: anchoKpi,
      alto: altoKpi,
      titulo: 'Disponible libre',
      pill: `${resumen.porcentajeLibre}%`,
      monto: this.presupuesto.formatearMonto(resumen.saldoDisponible, resumen.saldoDisponible > 0),
      subtexto: resumen.saldoDisponible >= 0 ? 'libre tras compromisos' : 'déficit mensual',
      bg: COLOR_FILA_SUAVE,
      borde: COLOR_BORDE,
      ink: resumen.saldoDisponible >= 0 ? COLOR_TEXTO : COLOR_ALERTA,
      pillBg: resumen.saldoDisponible >= 0 ? COLOR_GANANCIA_BG : COLOR_GASTO_BG,
      pillInk: resumen.saldoDisponible >= 0 ? COLOR_GANANCIA_INK : COLOR_GASTO_INK,
    });

    return y + alto;
  }

  private dibujarMiniKpi(
    doc: jsPDF,
    cfg: {
      x: number;
      y: number;
      ancho: number;
      alto: number;
      titulo: string;
      pill: string;
      monto: string;
      subtexto: string;
      bg: Rgb;
      borde: Rgb;
      ink: Rgb;
      pillBg?: Rgb;
      pillInk?: Rgb;
    },
  ): void {
    doc.setFillColor(cfg.bg.r, cfg.bg.g, cfg.bg.b);
    doc.setDrawColor(cfg.borde.r, cfg.borde.g, cfg.borde.b);
    doc.setLineWidth(0.24);
    doc.roundedRect(cfg.x, cfg.y, cfg.ancho, cfg.alto, 3.2, 3.2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(cfg.ink.r, cfg.ink.g, cfg.ink.b);
    doc.text(cfg.titulo, cfg.x + 3, cfg.y + 4.8);

    const pillBg = cfg.pillBg ?? COLOR_SUPERFICIE;
    const pillInk = cfg.pillInk ?? cfg.ink;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    const anchoPill = doc.getTextWidth(cfg.pill) + 3.6;
    doc.setFillColor(pillBg.r, pillBg.g, pillBg.b);
    doc.roundedRect(cfg.x + cfg.ancho - anchoPill - 2.6, cfg.y + 2.2, anchoPill, 3.6, 1.8, 1.8, 'F');
    doc.setTextColor(pillInk.r, pillInk.g, pillInk.b);
    doc.text(cfg.pill, cfg.x + cfg.ancho - 2.6 - anchoPill / 2, cfg.y + 4.6, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(cfg.ink.r, cfg.ink.g, cfg.ink.b);
    doc.text(cfg.monto, cfg.x + 3, cfg.y + 10.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text(this.ajustarTextoAncho(doc, cfg.subtexto, cfg.ancho - 6), cfg.x + 3, cfg.y + 15);
  }

  private calcularAltoTarjetaDesglose(cantidad: number): number {
    if (cantidad === 0) return 26;
    return 15.5 + cantidad * 11.5;
  }

  private dibujarTarjetaDesglose(
    doc: jsPDF,
    cfg: {
      titulo: string;
      subtitulo: string;
      totalTexto: string;
      colorTotal: Rgb;
      elementos: ElementoDistribucion[];
      textoVacio: string;
      modo: 'ingreso' | 'ahorro' | 'gasto';
      totalSumas: number;
    },
    x: number,
    y: number,
    ancho: number,
  ): number {
    const alto = this.calcularAltoTarjetaDesglose(cfg.elementos.length);
    this.dibujarTarjetaBento(doc, x, y, ancho, alto, 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.6);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    doc.text(cfg.titulo, x + 5, y + 6.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(cfg.colorTotal.r, cfg.colorTotal.g, cfg.colorTotal.b);
    doc.text(cfg.totalTexto, x + ancho - 5, y + 6.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text(this.ajustarTextoAncho(doc, cfg.subtitulo, ancho - 10), x + 5, y + 10.8);

    if (cfg.elementos.length === 0) {
      doc.setFontSize(8);
      doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
      doc.text(cfg.textoVacio, x + 5, y + 19.5);
      return y + alto;
    }

    let yItem = y + 14.2;
    for (const item of cfg.elementos) {
      this.dibujarElementoDesglose(doc, item, x + 5, yItem, ancho - 10, cfg.modo, cfg.totalSumas);
      yItem += 11.5;
    }

    return y + alto;
  }

  private dibujarGastosPaginados(
    doc: jsPDF,
    resumen: ResumenPersona,
    x: number,
    yInicial: number,
    ancho: number,
    pausadas: number,
  ): number {
    const gastos = resumen.distribucionRestas;
    const subtituloGastos = `Cada salida mensual (incluye ahorro fijo) sobre el 100% de tus ganancias (${resumen.porcentajeGastado}% en total)`;
    if (gastos.length === 0) {
      return this.dibujarTarjetaDesglose(
        doc,
        {
          titulo: 'Gastos reales al detalle',
          subtitulo: subtituloGastos,
          totalTexto: this.presupuesto.formatearMonto(0),
          colorTotal: COLOR_GASTO_INK,
          elementos: [],
          textoVacio: 'No tienes gastos ni ahorros mensuales activos este mes.',
          modo: 'gasto',
          totalSumas: resumen.totalSumas,
        },
        x,
        yInicial,
        ancho,
      );
    }

    let indice = 0;
    let yActual = yInicial;
    let primera = true;

    while (indice < gastos.length) {
      const disponible = LIMITE_INFERIOR_PAGINA - yActual - 16;
      const capacidad = Math.max(1, Math.floor(disponible / 11.5));
      const lote = gastos.slice(indice, indice + capacidad);

      yActual = this.dibujarTarjetaDesglose(
        doc,
        {
          titulo: primera ? 'Gastos reales al detalle' : 'Gastos reales (continuación)',
          subtitulo: subtituloGastos,
          totalTexto: `-${this.presupuesto.formatearMonto(resumen.totalRestas)}`,
          colorTotal: COLOR_GASTO_INK,
          elementos: lote,
          textoVacio: '',
          modo: 'gasto',
          totalSumas: resumen.totalSumas,
        },
        x,
        yActual,
        ancho,
      );

      indice += lote.length;
      if (indice < gastos.length) {
        this.dibujarPiePagina(doc, pausadas);
        doc.addPage();
        yActual = this.prepararLienzoPagina(doc, resumen, true);
        primera = false;
      }
    }

    return yActual;
  }

  private dibujarElementoDesglose(
    doc: jsPDF,
    item: ElementoDistribucion,
    x: number,
    y: number,
    ancho: number,
    modo: 'ingreso' | 'ahorro' | 'gasto',
    totalSumas: number,
  ): void {
    const rgb = this.hexARgb(item.color);
    doc.setFillColor(rgb.r, rgb.g, rgb.b);
    doc.circle(x + 1.2, y + 2.2, 1.1, 'F');

    const etiqueta =
      this.etiquetaClasificacion(item.clasificacion) ??
      (modo === 'gasto' && item.esAhorro ? 'Ahorro mensual' : null);
    const montoTexto =
      modo === 'ingreso'
        ? this.presupuesto.formatearMonto(item.monto, true)
        : modo === 'ahorro'
          ? this.presupuesto.formatearMonto(item.monto)
          : `-${this.presupuesto.formatearMonto(item.monto)}`;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(
      modo === 'ingreso'
        ? COLOR_GANANCIA_BAR.r
        : modo === 'ahorro'
          ? COLOR_ACENTO.r
          : COLOR_TEXTO.r,
      modo === 'ingreso'
        ? COLOR_GANANCIA_BAR.g
        : modo === 'ahorro'
          ? COLOR_ACENTO.g
          : COLOR_TEXTO.g,
      modo === 'ingreso'
        ? COLOR_GANANCIA_BAR.b
        : modo === 'ahorro'
          ? COLOR_ACENTO.b
          : COLOR_TEXTO.b,
    );
    doc.text(montoTexto, x + ancho, y + 2.8, { align: 'right' });

    const anchoMonto = doc.getTextWidth(montoTexto) + 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    const nombreCorto = this.ajustarTextoAncho(doc, item.nombre, ancho - anchoMonto - 4);
    doc.text(nombreCorto, x + 3.6, y + 2.8);

    // Sublínea de clasificación y porcentaje sobre ganancias
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    if (modo === 'gasto' && etiqueta) {
      const anchoPill = Math.min(34, doc.getTextWidth(etiqueta) + 3.6);
      const pillBg = item.esAhorro ? COLOR_ACENTO_BG : COLOR_PILL_BG;
      const pillText = item.esAhorro ? COLOR_ACENTO_INK : COLOR_MUTED;
      doc.setFillColor(pillBg.r, pillBg.g, pillBg.b);
      doc.roundedRect(x + 3.6, y + 4.1, anchoPill, 3.2, 1.6, 1.6, 'F');
      doc.setTextColor(pillText.r, pillText.g, pillText.b);
      doc.text(this.ajustarTextoAncho(doc, etiqueta, anchoPill - 2), x + 5.4, y + 6.4);
    } else if (etiqueta) {
      doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
      const subIzq =
        modo === 'ahorro' ? `${etiqueta} · ${item.porcentaje}% ahorro` : etiqueta;
      doc.text(this.ajustarTextoAncho(doc, subIzq, ancho - 26), x + 3.6, y + 6.3);
    }

    const textoPct =
      totalSumas > 0
        ? modo === 'gasto'
          ? `${item.porcentajeGanancias}% de tus ganancias · ${item.porcentaje}% de gastos`
          : `${item.porcentajeGanancias}% de ganancias`
        : `${item.porcentaje}% del grupo`;
    doc.setFont('helvetica', modo === 'gasto' ? 'bold' : 'normal');
    doc.setTextColor(
      modo === 'gasto' && totalSumas > 0 ? COLOR_GASTO_INK.r : COLOR_MUTED.r,
      modo === 'gasto' && totalSumas > 0 ? COLOR_GASTO_INK.g : COLOR_MUTED.g,
      modo === 'gasto' && totalSumas > 0 ? COLOR_GASTO_INK.b : COLOR_MUTED.b,
    );
    doc.text(textoPct, x + ancho, y + 6.3, { align: 'right' });

    // Barra de porcentaje sobre ganancias
    const yBarra = y + 8.1;
    doc.setFillColor(COLOR_LINEA_SUAVE.r, COLOR_LINEA_SUAVE.g, COLOR_LINEA_SUAVE.b);
    doc.roundedRect(x, yBarra, ancho, 1.3, 0.65, 0.65, 'F');

    const pctBarra = Math.min(100, Math.max(0, totalSumas > 0 ? item.porcentajeGanancias : item.porcentaje));
    const anchoFill = (pctBarra / 100) * ancho;
    if (anchoFill > 0.4) {
      doc.setFillColor(rgb.r, rgb.g, rgb.b);
      doc.roundedRect(x, yBarra, Math.max(1.3, anchoFill), 1.3, 0.65, 0.65, 'F');
    }
  }

  private calcularAltoCuentas(cuentas: CuentaAhorro[]): number {
    const proyAcum = this.presupuesto.ahorroAcumuladoProyectadoPersonaActiva();
    const altoBanner = proyAcum && proyAcum.montoMensualSeleccionado > 0 ? 11.5 : 0;
    return 15 + cuentas.length * 8 + altoBanner;
  }

  private dibujarAhorroCuentas(
    doc: jsPDF,
    cuentas: CuentaAhorro[],
    resumen: ResumenPersona,
    x: number,
    y: number,
    ancho: number,
  ): number {
    const alto = this.calcularAltoCuentas(cuentas);
    this.dibujarTarjetaBento(doc, x, y, ancho, alto, 4.8);

    const total = cuentas.reduce((acum, c) => acum + c.monto, 0);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    doc.text('Ahorro acumulado en cuentas', x + 5, y + 6.8);

    doc.text(this.presupuesto.formatearMonto(total), x + ancho - 5, y + 6.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text('Saldo actual registrado fuera del flujo del mes', x + 5, y + 10.6);

    let yFila = y + 15.5;
    for (const cta of cuentas) {
      const interesMes = this.presupuesto.calcularRendimientoMensualCuenta(cta);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
      doc.text(this.ajustarTextoAncho(doc, cta.nombre, ancho - 34), x + 5, yFila);
      doc.text(this.presupuesto.formatearMonto(cta.monto), x + ancho - 5, yFila, {
        align: 'right',
      });

      if (interesMes > 0 && cta.tasaAnual) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(COLOR_GANANCIA_INK.r, COLOR_GANANCIA_INK.g, COLOR_GANANCIA_INK.b);
        doc.text(
          `${cta.tasaAnual}% anual · +${this.presupuesto.formatearMonto(interesMes)}/mes`,
          x + 5,
          yFila + 3.2,
        );
      }

      yFila += 8;
    }

    const proyAcum =
      resumen.persona.id === this.presupuesto.personaActiva()?.id
        ? this.presupuesto.ahorroAcumuladoProyectadoPersonaActiva()
        : null;
    if (proyAcum && proyAcum.montoMensualSeleccionado > 0) {
      const yCaja = y + alto - 11.2;
      doc.setFillColor(COLOR_ACENTO_BG.r, COLOR_ACENTO_BG.g, COLOR_ACENTO_BG.b);
      doc.roundedRect(x + 4.5, yCaja, ancho - 9, 8.2, 2.5, 2.5, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(COLOR_ACENTO_INK.r, COLOR_ACENTO_INK.g, COLOR_ACENTO_INK.b);
      const total12m = this.presupuesto.formatearMonto(proyAcum.totalEn12Meses);
      const textoCaja = `En 12m con +${this.presupuesto.formatearMonto(proyAcum.montoMensualSeleccionado)}/mes: ${total12m}`;
      doc.text(this.ajustarTextoAncho(doc, textoCaja, ancho - 13), x + 6.5, yCaja + 5.1);
    }

    return y + alto;
  }

  private calcularAltoProyecciones(cantidad: number): number {
    const filas = Math.ceil(cantidad / 2);
    return 14.5 + filas * 23.5;
  }

  private dibujarProyeccionesResumen(
    doc: jsPDF,
    proyecciones: ProyeccionCalculada[],
    x: number,
    y: number,
    ancho: number,
  ): number {
    const alto = this.calcularAltoProyecciones(proyecciones.length);
    this.dibujarTarjetaBento(doc, x, y, ancho, alto, 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
    doc.text('Proyecciones configuradas', x + 5, y + 6.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
    doc.text('Metas estimadas a partir de tus aportes mensuales activos', x + 5, y + 10.6);

    const gap = 3.2;
    const columnas = proyecciones.length === 1 ? 1 : 2;
    const anchoCard = (ancho - 10 - (columnas - 1) * gap) / columnas;

    let yBase = y + 13.5;
    for (let i = 0; i < proyecciones.length; i++) {
      const col = i % columnas;
      if (i > 0 && col === 0) {
        yBase += 23.5;
      }
      const xCard = x + 5 + col * (anchoCard + gap);
      const proy = proyecciones[i];

      doc.setFillColor(COLOR_FILA_SUAVE.r, COLOR_FILA_SUAVE.g, COLOR_FILA_SUAVE.b);
      doc.setDrawColor(COLOR_LINEA_SUAVE.r, COLOR_LINEA_SUAVE.g, COLOR_LINEA_SUAVE.b);
      doc.setLineWidth(0.22);
      doc.roundedRect(xCard, yBase, anchoCard, 21, 3, 3, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
      doc.text(this.ajustarTextoAncho(doc, proy.nombre, anchoCard - 6), xCard + 3.2, yBase + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
      doc.text(
        `${this.presupuesto.formatearMonto(proy.montoMensual)}/mes · Horizonte ${proy.meses} ${proy.meses === 1 ? 'mes' : 'meses'}`,
        xCard + 3.2,
        yBase + 8.3,
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(COLOR_ACENTO.r, COLOR_ACENTO.g, COLOR_ACENTO.b);
      doc.text(this.presupuesto.formatearMonto(proy.montoProyectado), xCard + 3.2, yBase + 13.6);

      const anchoHito = (anchoCard - 6.4) / 3;
      const hitos = [
        { et: 'En 6m', val: this.presupuesto.formatearMonto(proy.monto6Meses) },
        { et: 'En 12m', val: this.presupuesto.formatearMonto(proy.monto12Meses) },
        { et: 'En 24m', val: this.presupuesto.formatearMonto(proy.monto24Meses) },
      ];
      hitos.forEach((hito, idx) => {
        const xH = xCard + 3.2 + idx * anchoHito;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.1);
        doc.setTextColor(COLOR_MUTED.r, COLOR_MUTED.g, COLOR_MUTED.b);
        doc.text(hito.et, xH, yBase + 17.3);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(COLOR_TEXTO.r, COLOR_TEXTO.g, COLOR_TEXTO.b);
        doc.text(hito.val, xH, yBase + 19.9);
      });
    }

    return y + alto;
  }

  private etiquetaClasificacion(clasificacion?: ClasificacionCategoria): string | null {
    if (!clasificacion || clasificacion === 'otro_gasto' || clasificacion === 'ingreso_extra') {
      return null;
    }
    return this.presupuesto.obtenerPlantilla(clasificacion)?.etiqueta ?? null;
  }

  private dibujarTarjetaBento(
    doc: jsPDF,
    x: number,
    y: number,
    ancho: number,
    alto: number,
    radio = 4.8,
  ): void {
    doc.setFillColor(COLOR_SUPERFICIE.r, COLOR_SUPERFICIE.g, COLOR_SUPERFICIE.b);
    doc.setDrawColor(COLOR_BORDE.r, COLOR_BORDE.g, COLOR_BORDE.b);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, ancho, alto, radio, radio, 'FD');
  }

  private dibujarPiePagina(doc: jsPDF, pausadas: number): void {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_PAUSADO.r, COLOR_PAUSADO.g, COLOR_PAUSADO.b);
    const notaPausadas =
      pausadas > 0
        ? ` · ${pausadas} ${pausadas === 1 ? 'categoría pausada no incluida' : 'categorías pausadas no incluidas'}`
        : '';
    doc.text(
      `Resumen financiero generado localmente en Cuadra${notaPausadas}.`,
      105,
      289,
      { align: 'center' },
    );
  }

  private ajustarTextoAncho(doc: jsPDF, texto: string, anchoMaximo: number): string {
    if (anchoMaximo <= 8) return '';
    if (doc.getTextWidth(texto) <= anchoMaximo) return texto;
    let recorte = texto;
    while (recorte.length > 1 && doc.getTextWidth(`${recorte}...`) > anchoMaximo) {
      recorte = recorte.slice(0, -1);
    }
    return `${recorte}...`;
  }

  private hexARgb(hex: string): Rgb {
    const limpio = hex.replace('#', '').trim();
    if (limpio.length !== 6) return { r: 100, g: 116, b: 139 };
    const valor = Number.parseInt(limpio, 16);
    if (Number.isNaN(valor)) return { r: 100, g: 116, b: 139 };
    return {
      r: (valor >> 16) & 255,
      g: (valor >> 8) & 255,
      b: valor & 255,
    };
  }
}
