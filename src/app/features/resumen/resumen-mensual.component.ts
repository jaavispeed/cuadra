import { Component, DestroyRef, computed, effect, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ClasificacionCategoria } from '../../models/presupuesto.model';
import { ExportacionPdfService } from '../../services/exportacion-pdf.service';
import { PresupuestoService } from '../../services/presupuesto.service';
import { FormatoMonedaPipe } from '../../shared/pipes/formato-moneda.pipe';

@Component({
  selector: 'app-resumen-mensual',
  imports: [FormatoMonedaPipe],
  template: `
    @if (resumen(); as res) {
      <div class="animar-entrada space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
              Resumen financiero de {{ res.persona.nombre }}
            </h1>
            <p class="mt-0.5 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
              Detalle no editable de cómo se reparte el 100% de tus ganancias mensuales.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              (click)="exportarPdf()"
              [disabled]="exportandoPdf()"
              aria-label="Descargar resumen financiero en PDF"
              class="group inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#1e62ec] px-4.5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              @if (exportandoPdf()) {
                <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                <span>Generando PDF...</span>
              } @else {
                <svg
                  class="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 3v11m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                  />
                </svg>
                <span>Resumen PDF</span>
              }
            </button>
          </div>
        </div>

        <section
          aria-labelledby="titulo-mapa-ganancias"
          class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                id="titulo-mapa-ganancias"
                class="text-[17px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
              >
                Distribución del 100% de tus ganancias
              </h2>
              <p class="mt-0.5 text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                @if (res.totalSumas === 0) {
                  Agrega al menos una fuente de ingreso activa para calcular los porcentajes sobre tus ganancias.
                } @else if (res.saldoDisponible >= 0) {
                  De tus
                  <span class="cifras-tabulares font-medium text-[#161b22] dark:text-[#f3f4f6]">
                    {{ ocultarGanancias() ? '••••••' : (res.totalSumas | formatoMoneda) }}
                  </span>
                  (100%), destinas
                  <span class="cifras-tabulares font-medium text-[#9e1c22] dark:text-[#fca5a5]">{{ res.porcentajeGastosReales }}%</span>
                  a gastos reales,
                  <span class="cifras-tabulares font-medium text-[#1e62ec] dark:text-[#7fb1ff]">{{ res.porcentajeAhorro }}%</span>
                  a ahorro fijo y conservas
                  <span class="cifras-tabulares font-medium text-[#157f4b] dark:text-[#4ade80]">{{ res.porcentajeLibre }}%</span>
                  disponible libre.
                } @else {
                  Tus compromisos ({{ res.porcentajeGastado }}% de tus ingresos) superan tus ganancias actuales por
                  <span class="cifras-tabulares font-medium text-[#c4242a] dark:text-[#fca5a5]">
                    {{ ocultarGanancias() || ocultarGastos() || ocultarAhorro() ? '••••••' : (excesoAbsoluto() | formatoMoneda) }}
                  </span>.
                }
              </p>
            </div>
          </div>

          @if (res.totalSumas > 0) {
            <div class="mt-4">
              <div
                class="flex h-3 w-full overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.08]"
                role="img"
                [attr.aria-label]="
                  'Distribución del 100 por ciento de ganancias: ' +
                  res.porcentajeGastosReales +
                  ' por ciento gastos reales, ' +
                  res.porcentajeAhorro +
                  ' por ciento ahorro fijo y ' +
                  porcentajeLibreSeguro() +
                  ' por ciento libre'
                "
              >
                @if (res.saldoDisponible >= 0) {
                  @if (barraGastosReales() > 0) {
                    <div
                      class="h-full bg-[#cbd5e1] dark:bg-white/25"
                      [style.width.%]="barraGastosReales()"
                    ></div>
                  }
                  @if (barraAhorro() > 0) {
                    <div
                      class="h-full bg-[#1e62ec] dark:bg-[#5a96ff]"
                      [style.width.%]="barraAhorro()"
                    ></div>
                  }
                  @if (porcentajeLibreSeguro() > 0) {
                    <div
                      class="h-full bg-[#157f4b] dark:bg-[#38b876]"
                      [style.width.%]="porcentajeLibreSeguro()"
                    ></div>
                  }
                } @else {
                  <div class="h-full w-full bg-[#c4242a] dark:bg-[#e5566f]"></div>
                }
              </div>

              <div class="cifras-tabulares mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                <span class="inline-flex items-center gap-1.5">
                  <span class="h-2.5 w-2.5 rounded-full bg-[#cbd5e1] dark:bg-white/30" aria-hidden="true"></span>
                  Gastos reales {{ res.porcentajeGastosReales }}%
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="h-2.5 w-2.5 rounded-full bg-[#1e62ec] dark:bg-[#5a96ff]" aria-hidden="true"></span>
                  Ahorro fijo {{ res.porcentajeAhorro }}%
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <span class="h-2.5 w-2.5 rounded-full bg-[#157f4b] dark:bg-[#38b876]" aria-hidden="true"></span>
                  Disponible libre {{ res.saldoDisponible >= 0 ? res.porcentajeLibre : 0 }}%
                </span>
              </div>
            </div>
          }

          <div class="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div class="rounded-[18px] border border-[#157f4b]/15 bg-[#f4fbf7] dark:border-[#38b876]/20 dark:bg-[#122018] p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="text-[12.5px] font-medium text-[#11663c] dark:text-[#4ade80]">Ganancias</p>
                <span class="cifras-tabulares rounded-full bg-white/80 dark:bg-black/20 px-2 py-0.5 text-[11px] font-semibold text-[#11663c] dark:text-[#4ade80]">
                  {{ res.totalSumas > 0 ? '100%' : '0%' }}
                </span>
              </div>
              <p class="cifras-tabulares mt-1.5 text-[21px] font-semibold tracking-tight text-[#11663c] dark:text-[#4ade80]">
                {{ ocultarGanancias() ? '••••••' : (res.totalSumas | formatoMoneda: res.totalSumas > 0) }}
              </p>
              <p class="cifras-tabulares mt-0.5 text-[11.5px] text-[#11663c]/75 dark:text-[#86efac]/75">
                {{ res.cantidadSumas }} {{ res.cantidadSumas === 1 ? 'fuente activa' : 'fuentes activas' }}
              </p>
            </div>

            <div class="rounded-[18px] border border-[#1e62ec]/15 bg-[#f4f8ff] dark:border-[#5a96ff]/20 dark:bg-[#131b29] p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="text-[12.5px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">Ahorro fijo</p>
                <span class="cifras-tabulares rounded-full bg-white/80 dark:bg-black/20 px-2 py-0.5 text-[11px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                  {{ res.porcentajeAhorro }}%
                </span>
              </div>
              <p class="cifras-tabulares mt-1.5 text-[21px] font-semibold tracking-tight text-[#1e62ec] dark:text-[#7fb1ff]">
                {{ ocultarAhorro() ? '••••••' : (res.totalAhorroFijo | formatoMoneda) }}
              </p>
              <p class="cifras-tabulares mt-0.5 text-[11.5px] text-[#1e62ec]/75 dark:text-[#9bc2ff]/75">
                de tus ganancias · {{ res.desgloseAhorroFijo.length }} {{ res.desgloseAhorroFijo.length === 1 ? 'categoría' : 'categorías' }}
              </p>
            </div>

            <div class="rounded-[18px] border border-[#c4242a]/15 bg-[#fff6f5] dark:border-[#e5566f]/20 dark:bg-[#211416] p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="text-[12.5px] font-medium text-[#9e1c22] dark:text-[#fca5a5]">Gastos reales</p>
                <span class="cifras-tabulares rounded-full bg-white/80 dark:bg-black/20 px-2 py-0.5 text-[11px] font-semibold text-[#9e1c22] dark:text-[#fca5a5]">
                  {{ res.porcentajeGastosReales }}%
                </span>
              </div>
              <p class="cifras-tabulares mt-1.5 text-[21px] font-semibold tracking-tight text-[#9e1c22] dark:text-[#fca5a5]">
                @if (ocultarGastos()) {
                  ••••••
                } @else if (res.totalGastosReales > 0) {
                  -{{ res.totalGastosReales | formatoMoneda }}
                } @else {
                  {{ 0 | formatoMoneda }}
                }
              </p>
              <p class="cifras-tabulares mt-0.5 text-[11.5px] text-[#9e1c22]/75 dark:text-[#fca5a5]/75">
                de tus ganancias · {{ res.desgloseGastosReales.length }} {{ res.desgloseGastosReales.length === 1 ? 'categoría' : 'categorías' }}
              </p>
            </div>

            <div class="rounded-[18px] border border-[#e6eaf0] bg-[#f8fafc] dark:border-white/10 dark:bg-[#1e2025] p-4">
              <div class="flex items-center justify-between gap-2">
                <p class="text-[12.5px] font-medium text-[#57606a] dark:text-[#a3abb5]">Disponible libre</p>
                <span
                  class="cifras-tabulares rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  [class]="
                    res.saldoDisponible >= 0
                      ? 'bg-[#e6f7ee] text-[#11663c] dark:bg-[#38b876]/15 dark:text-[#4ade80]'
                      : 'bg-[#ffedea] text-[#9e1c22] dark:bg-[#e5566f]/20 dark:text-[#fca5a5]'
                  "
                >
                  {{ res.porcentajeLibre }}%
                </span>
              </div>
              <p
                class="cifras-tabulares mt-1.5 text-[21px] font-semibold tracking-tight"
                [class]="
                  res.saldoDisponible >= 0
                    ? 'text-[#161b22] dark:text-[#f3f4f6]'
                    : 'text-[#c4242a] dark:text-[#fca5a5]'
                "
              >
                {{
                  ocultarGanancias() || ocultarGastos() || ocultarAhorro()
                    ? '••••••'
                    : (res.saldoDisponible | formatoMoneda: res.saldoDisponible > 0)
                }}
              </p>
              <p class="mt-0.5 text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                {{ res.saldoDisponible >= 0 ? 'libre tras compromisos' : 'déficit mensual' }}
              </p>
            </div>
          </div>
        </section>

        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div class="space-y-6 lg:col-span-5">
            <section
              aria-labelledby="titulo-detalle-ganancias"
              class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6"
            >
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="titulo-detalle-ganancias"
                    class="text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                  >
                    Fuentes de ganancia
                  </h2>
                  <p class="mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                    Base 100% de tus ingresos mensuales
                  </p>
                </div>
                <span class="cifras-tabulares text-[14px] font-semibold text-[#157f4b] dark:text-[#4ade80]">
                  {{ ocultarGanancias() ? '••••••' : (res.totalSumas | formatoMoneda: res.totalSumas > 0) }}
                </span>
              </div>

              @if (res.distribucionSumas.length === 0) {
                <p class="mt-5 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                  No tienes ganancias activas registradas.
                </p>
              } @else {
                <ul class="mt-4 divide-y divide-[#eef2f7] dark:divide-white/6">
                  @for (item of res.distribucionSumas; track item.id) {
                    <li class="py-3 first:pt-1 last:pb-1">
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span
                              class="h-2.5 w-2.5 shrink-0 rounded-full"
                              [style.background-color]="item.color"
                              aria-hidden="true"
                            ></span>
                            <span class="truncate text-[14px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                              {{ item.nombre }}
                            </span>
                          </div>
                          @if (etiquetaClasificacion(item.clasificacion); as etiqueta) {
                            <p class="mt-0.5 pl-4.5 text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                              {{ etiqueta }}
                            </p>
                          }
                        </div>

                        <div class="cifras-tabulares shrink-0 text-right">
                          <p class="text-[14px] font-semibold text-[#157f4b] dark:text-[#4ade80]">
                            {{ ocultarGanancias() ? '••••••' : (item.monto | formatoMoneda: true) }}
                          </p>
                          <p class="text-[11.5px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                            {{ item.porcentajeGanancias }}% de ganancias
                          </p>
                        </div>
                      </div>

                      <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.08]">
                        <div
                          class="h-full rounded-full"
                          [style.width.%]="acotarPorcentaje(item.porcentajeGanancias)"
                          [style.background-color]="item.color"
                        ></div>
                      </div>
                    </li>
                  }
                </ul>
              }
            </section>

            <section
              aria-labelledby="titulo-detalle-ahorro"
              class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6"
            >
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="titulo-detalle-ahorro"
                    class="text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                  >
                    Ahorro e inversión al detalle
                  </h2>
                  <p class="cifras-tabulares mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                    Representa el {{ res.porcentajeAhorro }}% del total de tus ganancias
                  </p>
                </div>
                <span class="cifras-tabulares text-[14px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                  {{ ocultarAhorro() ? '••••••' : (res.totalAhorroFijo | formatoMoneda) }}
                </span>
              </div>

              @if (res.desgloseAhorroFijo.length === 0) {
                <p class="mt-5 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                  No tienes categorías activas de ahorro o inversión fija.
                </p>
              } @else {
                <ul class="mt-4 divide-y divide-[#eef2f7] dark:divide-white/6">
                  @for (item of res.desgloseAhorroFijo; track item.id) {
                    <li class="py-3 first:pt-1 last:pb-1">
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span
                              class="h-2.5 w-2.5 shrink-0 rounded-full"
                              [style.background-color]="item.color"
                              aria-hidden="true"
                            ></span>
                            <span class="truncate text-[14px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                              {{ item.nombre }}
                            </span>
                          </div>
                          @if (etiquetaClasificacion(item.clasificacion); as etiqueta) {
                            <p class="mt-0.5 pl-4.5 text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                              {{ etiqueta }} · {{ item.porcentaje }}% de tu ahorro
                            </p>
                          }
                        </div>

                        <div class="cifras-tabulares shrink-0 text-right">
                          <p class="text-[14px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                            {{ ocultarAhorro() ? '••••••' : (item.monto | formatoMoneda) }}
                          </p>
                          <p class="text-[11.5px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                            @if (res.totalSumas > 0) {
                              {{ item.porcentajeGanancias }}% de ganancias
                            } @else {
                              —
                            }
                          </p>
                        </div>
                      </div>

                      @if (res.totalSumas > 0) {
                        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.08]">
                          <div
                            class="h-full rounded-full"
                            [style.width.%]="acotarPorcentaje(item.porcentajeGanancias)"
                            [style.background-color]="item.color"
                          ></div>
                        </div>
                      }
                    </li>
                  }
                </ul>
              }
            </section>
          </div>

          <section
            aria-labelledby="titulo-detalle-gastos"
            class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6 lg:col-span-7"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2
                  id="titulo-detalle-gastos"
                  class="text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                >
                  Gastos reales al detalle
                </h2>
                <p class="cifras-tabulares mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                  Cada salida mensual (incluye ahorro fijo) sobre el 100% de tus ganancias ({{ res.porcentajeGastado }}% en total)
                </p>
              </div>
              <span class="cifras-tabulares text-[15px] font-semibold text-[#9e1c22] dark:text-[#fca5a5]">
                @if (ocultarGastos() || (res.totalAhorroFijo > 0 && ocultarAhorro())) {
                  ••••••
                } @else if (res.totalRestas > 0) {
                  -{{ res.totalRestas | formatoMoneda }}
                } @else {
                  {{ 0 | formatoMoneda }}
                }
              </span>
            </div>

            @if (res.distribucionRestas.length === 0) {
              <p class="mt-6 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                No tienes gastos ni ahorros mensuales activos registrados este mes.
              </p>
            } @else {
              <ul class="mt-4 divide-y divide-[#eef2f7] dark:divide-white/6">
                @for (item of gastosRealesPaginados(); track item.id) {
                  <li class="py-3.5 first:pt-1 last:pb-1">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                          <span
                            class="h-2.5 w-2.5 shrink-0 rounded-full"
                            [style.background-color]="item.color"
                            aria-hidden="true"
                          ></span>
                          <span class="truncate text-[14.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                            {{ item.nombre }}
                          </span>
                          @let etiqueta = etiquetaClasificacion(item.clasificacion) ?? (item.esAhorro ? 'Ahorro mensual' : null);
                          @if (etiqueta) {
                            <span
                              class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                              [class]="
                                item.esAhorro
                                  ? 'bg-[#e8f0fe] text-[#1e62ec] dark:bg-[#5a96ff]/15 dark:text-[#9bc2ff]'
                                  : 'bg-[#f5f7fa] dark:bg-white/8 text-[#57606a] dark:text-[#a3abb5]'
                              "
                            >
                              {{ etiqueta }}
                            </span>
                          }
                        </div>
                      </div>

                      <div class="cifras-tabulares shrink-0 text-right">
                        <p class="text-[14.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                          {{
                            (item.esAhorro ? ocultarAhorro() || ocultarGastos() : ocultarGastos())
                              ? '••••••'
                              : '-' + (item.monto | formatoMoneda)
                          }}
                        </p>
                        <p class="text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                          @if (res.totalSumas > 0) {
                            <span class="font-semibold text-[#9e1c22] dark:text-[#fca5a5]">
                              {{ item.porcentajeGanancias }}% de tus ganancias
                            </span>
                            · {{ item.porcentaje }}% de gastos
                          } @else {
                            {{ item.porcentaje }}% de gastos
                          }
                        </p>
                      </div>
                    </div>

                    <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.08]">
                      <div
                        class="h-full rounded-full"
                        [style.width.%]="acotarPorcentaje(res.totalSumas > 0 ? item.porcentajeGanancias : item.porcentaje)"
                        [style.background-color]="item.color"
                      ></div>
                    </div>
                  </li>
                }
              </ul>

              @if (totalPaginasGastos() > 1) {
                <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef2f7] dark:border-white/8 pt-3.5">
                  <span class="cifras-tabulares text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                    Mostrando {{ rangoInicioGastos() }}–{{ rangoFinGastos() }} de {{ res.distribucionRestas.length }}
                  </span>

                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      (click)="cambiarPaginaGastos(paginaGastosSegura() - 1)"
                      [disabled]="paginaGastosSegura() <= 1"
                      aria-label="Página anterior de gastos reales"
                      class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      Anterior
                    </button>
                    <span class="cifras-tabulares px-1.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                      {{ paginaGastosSegura() }} / {{ totalPaginasGastos() }}
                    </span>
                    <button
                      type="button"
                      (click)="cambiarPaginaGastos(paginaGastosSegura() + 1)"
                      [disabled]="paginaGastosSegura() >= totalPaginasGastos()"
                      aria-label="Página siguiente de gastos reales"
                      class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              }
            }
          </section>
        </div>

        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            aria-labelledby="titulo-resumen-patrimonio"
            class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6 lg:col-span-5"
          >
            <div class="flex items-baseline justify-between gap-2">
              <div>
                <h2
                  id="titulo-resumen-patrimonio"
                  class="text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                >
                  Ahorro acumulado en cuentas
                </h2>
                <p class="mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                  Saldo actual registrado fuera del flujo del mes
                </p>
              </div>
              <span class="cifras-tabulares text-[16px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                {{ ocultarAhorro() ? '••••••' : (totalAhorroCuentas() | formatoMoneda) }}
              </span>
            </div>

            @if (cuentasAhorro().length === 0) {
              <p class="mt-4 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                No tienes cuentas de ahorro registradas en Categorías.
              </p>
            } @else {
              <ul class="mt-4 divide-y divide-[#eef2f7] dark:divide-white/6">
                @for (cuenta of cuentasAhorro(); track cuenta.id) {
                  @let interesCuenta = servicioPresupuesto.calcularRendimientoMensualCuenta(cuenta);
                  <li class="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1">
                    <div class="min-w-0">
                      <p class="truncate text-[14px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                        {{ cuenta.nombre }}
                      </p>
                      @if (interesCuenta > 0) {
                        <p class="cifras-tabulares text-[11.5px] text-[#11663c] dark:text-[#4ade80]">
                          {{ cuenta.tasaAnual }}% anual · +{{ ocultarGanancias() || ocultarAhorro() ? '••••' : (interesCuenta | formatoMoneda) }}/mes
                        </p>
                      }
                    </div>
                    <span class="cifras-tabulares shrink-0 text-[14px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                      {{ ocultarAhorro() ? '••••••' : (cuenta.monto | formatoMoneda) }}
                    </span>
                  </li>
                }
              </ul>

              @if (ahorroAcumulado(); as proyAcum) {
                @if (proyAcum.montoMensualSeleccionado > 0) {
                  <div class="mt-4 rounded-[14px] bg-[#f4f8ff] dark:bg-[#131b29] px-3.5 py-2.5 text-[12.5px] text-[#1e62ec] dark:text-[#7fb1ff]">
                    <p>
                      Sumando tu ahorro fijo seleccionado de <span class="cifras-tabulares font-semibold">{{ ocultarAhorro() ? '••••••' : (proyAcum.montoMensualSeleccionado | formatoMoneda) }}/mes</span>, en 12 meses alcanzarías <span class="cifras-tabulares font-semibold">{{ ocultarAhorro() ? '••••••' : (proyAcum.totalEn12Meses | formatoMoneda) }}</span>.
                    </p>
                    <p class="mt-1 text-[11.5px] opacity-85">
                      Incluye:
                      @for (cat of proyAcum.categoriasIncluidas; track cat.id; let ultima = $last) {
                        {{ cat.nombre }}{{ ultima ? '' : ', ' }}
                      }
                    </p>
                  </div>
                }
              }
            }
          </section>

          <section
            aria-labelledby="titulo-resumen-proyecciones"
            class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6 lg:col-span-7"
          >
            <h2
              id="titulo-resumen-proyecciones"
              class="text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
            >
              Proyecciones configuradas
            </h2>
            <p class="mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
              Metas estimadas a partir de tus aportes mensuales activos
            </p>

            @if (proyecciones().length === 0) {
              <p class="mt-4 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                No tienes proyecciones de ahorro configuradas actualmente.
              </p>
            } @else {
              <div class="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                @for (proy of proyecciones(); track proy.id) {
                  <article class="rounded-[18px] border border-[#eef2f7] dark:border-white/8 bg-[#f8fafc] dark:bg-[#1e2025]/60 p-4">
                    <p class="truncate text-[14px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                      {{ proy.nombre }}
                    </p>
                    <p class="cifras-tabulares mt-0.5 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                      {{ ocultarAhorro() ? '••••••' : (proy.montoMensual | formatoMoneda) }}/mes · Horizonte {{ proy.meses }} {{ proy.meses === 1 ? 'mes' : 'meses' }}
                    </p>
                    <p class="cifras-tabulares mt-2.5 text-[22px] font-semibold tracking-tight text-[#1e62ec] dark:text-[#7fb1ff]">
                      {{ ocultarAhorro() ? '••••••' : (proy.montoProyectado | formatoMoneda) }}
                    </p>
                    <div class="cifras-tabulares mt-2.5 grid grid-cols-3 gap-2 border-t border-[#e6eaf0] dark:border-white/8 pt-2.5 text-[11.5px]">
                      <div>
                        <p class="text-[#57606a] dark:text-[#a3abb5]">En 6m</p>
                        <p class="font-medium text-[#161b22] dark:text-[#f3f4f6]">
                          {{ ocultarAhorro() ? '••••' : (proy.monto6Meses | formatoMoneda) }}
                        </p>
                      </div>
                      <div>
                        <p class="text-[#57606a] dark:text-[#a3abb5]">En 12m</p>
                        <p class="font-medium text-[#161b22] dark:text-[#f3f4f6]">
                          {{ ocultarAhorro() ? '••••' : (proy.monto12Meses | formatoMoneda) }}
                        </p>
                      </div>
                      <div>
                        <p class="text-[#57606a] dark:text-[#a3abb5]">En 24m</p>
                        <p class="font-medium text-[#161b22] dark:text-[#f3f4f6]">
                          {{ ocultarAhorro() ? '••••' : (proy.monto24Meses | formatoMoneda) }}
                        </p>
                      </div>
                    </div>
                  </article>
                }
              </div>
            }
          </section>
        </div>

        @if (cantidadPausadas() > 0) {
          <p class="text-center text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
            Tienes {{ cantidadPausadas() }} {{ cantidadPausadas() === 1 ? 'categoría pausada' : 'categorías pausadas' }} que no se {{ cantidadPausadas() === 1 ? 'incluye' : 'incluyen' }} en los porcentajes de este resumen.
          </p>
        }
      </div>
    } @else {
      <section
        class="animar-entrada mx-auto my-8 max-w-md rounded-[26px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-7 text-center"
      >
        <h1 class="text-[20px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
          Sin perfil seleccionado
        </h1>
        <p class="mt-2 text-[14px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
          Crea una billetera para consultar tu resumen porcentual y exportar tu cartola PDF.
        </p>
        <button
          type="button"
          (click)="solicitarNuevaPersona.emit()"
          class="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Crear perfil
        </button>
      </section>
    }
  `,
})
export class ResumenMensualComponent {
  readonly solicitarNuevaPersona = output<void>();

  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly servicioPdf = inject(ExportacionPdfService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resumen = this.servicioPresupuesto.resumenPersonaActiva;
  readonly proyecciones = this.servicioPresupuesto.proyeccionesPersonaActiva;
  readonly cuentasAhorro = this.servicioPresupuesto.cuentasAhorroPersonaActiva;
  readonly totalAhorroCuentas = this.servicioPresupuesto.totalAhorroCuentasPersonaActiva;
  readonly ahorroAcumulado = this.servicioPresupuesto.ahorroAcumuladoProyectadoPersonaActiva;
  readonly ocultarGanancias = this.servicioPresupuesto.ocultarGanancias;
  readonly ocultarGastos = this.servicioPresupuesto.ocultarGastos;
  readonly ocultarAhorro = this.servicioPresupuesto.ocultarAhorro;

  readonly exportandoPdf = signal<boolean>(false);
  readonly tamanoPaginaGastos = 5;
  readonly paginaGastos = signal<number>(1);

  readonly totalPaginasGastos = computed(() => {
    const cantidad = this.resumen()?.distribucionRestas.length ?? 0;
    return Math.max(1, Math.ceil(cantidad / this.tamanoPaginaGastos));
  });

  readonly paginaGastosSegura = computed(() =>
    Math.min(this.paginaGastos(), this.totalPaginasGastos()),
  );

  readonly gastosRealesPaginados = computed(() => {
    const lista = this.resumen()?.distribucionRestas ?? [];
    const inicio = (this.paginaGastosSegura() - 1) * this.tamanoPaginaGastos;
    return lista.slice(inicio, inicio + this.tamanoPaginaGastos);
  });

  readonly rangoInicioGastos = computed(() => {
    const cantidad = this.resumen()?.distribucionRestas.length ?? 0;
    return cantidad === 0 ? 0 : (this.paginaGastosSegura() - 1) * this.tamanoPaginaGastos + 1;
  });

  readonly rangoFinGastos = computed(() => {
    const cantidad = this.resumen()?.distribucionRestas.length ?? 0;
    return Math.min(this.paginaGastosSegura() * this.tamanoPaginaGastos, cantidad);
  });

  constructor() {
    effect(() => {
      this.servicioPresupuesto.personaActivaId();
      this.paginaGastos.set(1);
    });
  }

  cambiarPaginaGastos(nuevaPagina: number): void {
    const acotada = Math.max(1, Math.min(nuevaPagina, this.totalPaginasGastos()));
    this.paginaGastos.set(acotada);
  }

  readonly cantidadPausadas = computed(
    () => this.servicioPresupuesto.categoriasPersonaActiva().filter((c) => !c.activa).length,
  );

  readonly excesoAbsoluto = computed(() =>
    Math.abs(Math.min(0, this.resumen()?.saldoDisponible ?? 0)),
  );

  readonly barraGastosReales = computed(() => {
    const res = this.resumen();
    if (!res || res.totalSumas <= 0 || res.saldoDisponible < 0) return 0;
    return this.acotarPorcentaje(res.porcentajeGastosReales);
  });

  readonly barraAhorro = computed(() => {
    const res = this.resumen();
    if (!res || res.totalSumas <= 0 || res.saldoDisponible < 0) return 0;
    return Math.min(Math.max(0, 100 - this.barraGastosReales()), this.acotarPorcentaje(res.porcentajeAhorro));
  });

  readonly porcentajeLibreSeguro = computed(() => {
    const res = this.resumen();
    if (!res || res.totalSumas <= 0 || res.saldoDisponible < 0) return 0;
    return Math.max(0, Math.round((100 - this.barraGastosReales() - this.barraAhorro()) * 10) / 10);
  });

  acotarPorcentaje(valor: number): number {
    return Math.min(100, Math.max(0, valor));
  }

  etiquetaClasificacion(clasificacion?: ClasificacionCategoria): string | null {
    if (!clasificacion || clasificacion === 'otro_gasto' || clasificacion === 'ingreso_extra') {
      return null;
    }
    return this.servicioPresupuesto.obtenerPlantilla(clasificacion)?.etiqueta ?? null;
  }

  exportarPdf(): void {
    if (this.exportandoPdf()) return;
    this.exportandoPdf.set(true);

    this.servicioPdf
      .exportarPdfPresupuesto()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.exportandoPdf.set(false)),
      )
      .subscribe();
  }
}
