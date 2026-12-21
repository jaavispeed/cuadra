import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, tap } from 'rxjs';
import { ClasificacionCategoria, TipoCategoria } from '../../models/presupuesto.model';
import {
  GeminiIaService,
  NivelTarjetaIa,
  OPCIONES_ANALISIS_IA,
  ResultadoAnalisisIa,
  SugerenciaReclasificacionIa,
  TipoAnalisisIa,
} from '../../services/gemini-ia.service';
import { PresupuestoService } from '../../services/presupuesto.service';
import { ModalDialogoComponent } from '../../shared/modal-dialogo/modal-dialogo.component';

@Component({
  selector: 'app-analisis-ia',
  imports: [ModalDialogoComponent],
  template: `
    @if (servicioPresupuesto.personaActiva(); as persona) {
      <div class="animar-entrada space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
              Análisis con IA de {{ persona.nombre }}
            </h1>
            <p class="mt-0.5 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
              Lectura inteligente por enfoque con historial guardado · {{ servicioGemini.modelo() }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              (click)="solicitarConfigurarIa.emit()"
              aria-label="Configurar conexión y modelo de IA"
              class="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              <svg class="h-4 w-4 shrink-0 text-[#1e62ec] dark:text-[#5a96ff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
              </svg>
              <span>{{ servicioGemini.tieneApiKey() ? 'Configurar IA' : 'Conectar IA' }}</span>
              @if (servicioGemini.tieneApiKey()) {
                <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38b876]" aria-hidden="true"></span>
              }
            </button>

            @if (servicioGemini.cargandoRespuesta()) {
              <button
                type="button"
                (click)="cancelarAnalisis()"
                class="inline-flex min-h-[40px] items-center rounded-full border border-[#c4242a]/25 dark:border-[#e5566f]/30 bg-[#fff6f5] dark:bg-[#211416] px-4 text-[13.5px] font-medium text-[#9e1c22] dark:text-[#fca5a5] hover:bg-[#ffedea] dark:hover:bg-[#e5566f]/20 active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                Cancelar
              </button>
            }

            <button
              type="button"
              (click)="generarAnalisis()"
              [disabled]="!servicioGemini.tieneApiKey() || servicioGemini.cargandoRespuesta()"
              class="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#1e62ec] px-4.5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color,opacity] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              @if (servicioGemini.cargandoRespuesta()) {
                <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                <span>Analizando...</span>
              } @else if (analisisGuardadoActual()) {
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Volver a generar</span>
              } @else {
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
                  />
                </svg>
                <span>Generar análisis</span>
              }
            </button>
          </div>
        </div>

        @if (!servicioGemini.tieneApiKey()) {
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#ca8a04]/30 dark:border-[#facc15]/25 bg-[#fefce8] dark:bg-[#241f11] px-4 py-3 text-[13px] text-[#854d0e] dark:text-[#fde047]">
            <div class="flex items-center gap-2.5">
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <span>Configura tu API Key de Gemini para generar o actualizar análisis de tu presupuesto.</span>
            </div>
            <button
              type="button"
              (click)="solicitarConfigurarIa.emit()"
              class="rounded-full bg-[#854d0e] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#713f12] dark:bg-[#fde047] dark:text-[#141108] dark:hover:bg-[#fef08a] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              Configurar ahora
            </button>
          </div>
        }

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <aside class="space-y-3 lg:col-span-4" aria-label="Opciones de análisis con IA">
            <div class="flex items-center justify-between px-1">
              <h2 class="text-[13px] font-semibold uppercase tracking-wide text-[#57606a] dark:text-[#a3abb5]">
                Enfoques disponibles
              </h2>
              <span class="text-[12px] text-[#656d76] dark:text-[#8c95a0]">
                {{ totalGuardados() }}/{{ opcionesAnalisis.length }} guardados
              </span>
            </div>

            <div class="space-y-2.5" role="radiogroup" aria-label="Seleccionar enfoque de análisis">
              @for (opcion of opcionesAnalisis; track opcion.id) {
                @let seleccionada = servicioGemini.tipoAnalisisSeleccionado() === opcion.id;
                @let guardado = obtenerGuardadoPorTipo(opcion.id);
                @let cargandoEsta = servicioGemini.cargandoRespuesta() && servicioGemini.cargandoTipoAnalisis() === opcion.id;

                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="seleccionada"
                  (click)="servicioGemini.seleccionarTipoAnalisis(opcion.id)"
                  class="w-full text-left rounded-[18px] border p-4 active:scale-[0.99] transition-[transform,border-color,background-color,box-shadow] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    seleccionada
                      ? 'border-[#1e62ec] dark:border-[#5a96ff] bg-white dark:bg-[#16171a] ring-1 ring-[#1e62ec]/20 dark:ring-[#5a96ff]/25 shadow-sm'
                      : 'border-[#e6eaf0] dark:border-white/10 bg-white/80 dark:bg-[#16171a]/70 hover:border-[#cfd6e0] dark:hover:border-white/20 hover:bg-white dark:hover:bg-[#16171a]'
                  "
                >
                  <div class="flex items-start gap-3">
                    <span
                      class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-150"
                      [class]="
                        seleccionada
                          ? 'border-[#1e62ec] dark:border-[#5a96ff] bg-[#1e62ec] dark:bg-[#5a96ff]'
                          : 'border-[#c5ccd6] dark:border-white/25 bg-transparent'
                      "
                      aria-hidden="true"
                    >
                      @if (seleccionada) {
                        <span class="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0d0e10]"></span>
                      }
                    </span>

                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[14px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                          {{ opcion.titulo }}
                        </span>
                        @if (opcion.recomendado) {
                          <span class="rounded-full bg-[#e6f7ee] dark:bg-[#38b876]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#11663c] dark:text-[#4ade80]">
                            Recomendado
                          </span>
                        }
                      </div>

                      <p class="mt-1 text-[12px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">
                        {{ opcion.pregunta }}
                      </p>

                      <p class="mt-0.5 text-[12.5px] leading-[1.5] text-[#57606a] dark:text-[#a3abb5]">
                        {{ opcion.descripcion }}
                      </p>

                      @if (cargandoEsta) {
                        <div class="mt-3 flex items-center gap-2 border-t border-[#eef2f7] dark:border-white/8 pt-2.5 text-[11.5px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">
                          <span class="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                          <span>Generando análisis...</span>
                        </div>
                      } @else if (guardado) {
                        <div class="mt-3 space-y-1 border-t border-[#eef2f7] dark:border-white/8 pt-2.5">
                          <div class="flex items-center justify-between gap-2 text-[11px]">
                            <span class="inline-flex items-center gap-1.5 font-semibold text-[#11663c] dark:text-[#4ade80]">
                              <span class="h-1.5 w-1.5 rounded-full bg-[#157f4b] dark:bg-[#4ade80]" aria-hidden="true"></span>
                              Análisis guardado
                            </span>
                            <span class="cifras-tabulares text-[#656d76] dark:text-[#8c95a0]">
                              {{ formatearFechaCorta(guardado.fechaIso) }}
                            </span>
                          </div>
                          <p class="line-clamp-2 text-[12px] leading-[1.45] text-[#4b5563] dark:text-[#9ca3af]">
                            {{ obtenerPreviewTexto(guardado) }}
                          </p>
                        </div>
                      } @else {
                        <div class="mt-3 border-t border-[#eef2f7] dark:border-white/8 pt-2.5 text-[11.5px] text-[#8c95a0] dark:text-[#6e7681]">
                          Sin análisis guardado aún
                        </div>
                      }
                    </div>
                  </div>
                </button>
              }
            </div>
          </aside>

          <section class="lg:col-span-8" aria-live="polite">
            @if (cargandoOpcionActual()) {
              <div class="rounded-[22px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-6 space-y-5">
                <div class="flex items-center gap-3">
                  <span class="h-4 w-4 shrink-0 rounded-full border-2 border-[#1e62ec] dark:border-[#5a96ff] border-t-transparent animate-spin"></span>
                  <div>
                    <p class="text-[15px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                      Analizando: {{ opcionSeleccionada().titulo }}
                    </p>
                    <p class="text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                      {{ opcionSeleccionada().resumenAccion }}
                    </p>
                  </div>
                </div>

                <div class="space-y-3 border-t border-[#eef2f7] dark:border-white/8 pt-4">
                  <div class="rounded-r-[12px] rounded-l-[3px] border border-[#eef2f7] dark:border-white/8 border-l-[3.5px] border-l-[#d3d9e2] dark:border-l-white/20 bg-[#fafbfc] dark:bg-[#1c1d21] p-4 space-y-2.5 animate-pulse">
                    <div class="h-3 w-20 rounded bg-[#e6eaf0] dark:bg-white/10"></div>
                    <div class="h-4 w-2/3 rounded bg-[#e6eaf0] dark:bg-white/10"></div>
                    <div class="h-3 w-full rounded bg-[#eef2f7] dark:bg-white/6"></div>
                    <div class="h-3 w-5/6 rounded bg-[#eef2f7] dark:bg-white/6"></div>
                  </div>
                  <div class="rounded-r-[12px] rounded-l-[3px] border border-[#eef2f7] dark:border-white/8 border-l-[3.5px] border-l-[#d3d9e2] dark:border-l-white/20 bg-[#fafbfc] dark:bg-[#1c1d21] p-4 space-y-2.5 animate-pulse">
                    <div class="h-3 w-24 rounded bg-[#e6eaf0] dark:bg-white/10"></div>
                    <div class="h-4 w-1/2 rounded bg-[#e6eaf0] dark:bg-white/10"></div>
                    <div class="h-3 w-11/12 rounded bg-[#eef2f7] dark:bg-white/6"></div>
                  </div>
                </div>
              </div>
            } @else if (analisisGuardadoActual(); as resultado) {
              <div class="rounded-[22px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-6 space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef2f7] dark:border-white/8 pb-4">
                  <div class="space-y-0.5">
                    <div class="flex items-center gap-2">
                      <span class="inline-flex items-center gap-1.5 rounded-full bg-[#f4f8ff] dark:bg-[#5a96ff]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                        {{ opcionSeleccionada().titulo }}
                      </span>
                      <span class="cifras-tabulares text-[12px] text-[#656d76] dark:text-[#8c95a0]">
                        {{ formatearFechaCompleta(resultado.fechaIso) }}
                      </span>
                    </div>
                  </div>

                  <span class="text-[11.5px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                    Modelo: {{ resultado.modeloUtilizado }}
                  </span>
                </div>

                @if (resultado.estructurado; as est) {
                  <article class="space-y-4">
                    @if (est.introduccion) {
                      <div class="rounded-[16px] border border-[#e6eaf0] dark:border-white/10 bg-[#f8fafc] dark:bg-[#1a1c20] p-4 space-y-1.5">
                        <p class="text-[11.5px] font-semibold uppercase tracking-wide text-[#1e62ec] dark:text-[#7fb1ff]">
                          Resumen ejecutivo
                        </p>
                        <p class="text-[14px] leading-[1.7] text-[#161b22] dark:text-[#e5e7eb]">
                          {{ est.introduccion }}
                        </p>
                      </div>
                    }

                    @if (reclasificacionesPendientes().length > 0) {
                      <div class="rounded-[16px] border border-[#ca8a04]/30 dark:border-[#facc15]/25 bg-[#fefce8]/80 dark:bg-[#241f11] p-4 space-y-3">
                        <div class="flex flex-wrap items-start justify-between gap-3">
                          <div class="space-y-0.5">
                            <p class="text-[13.5px] font-semibold text-[#854d0e] dark:text-[#fde047]">
                              Categorías mal catalogadas ({{ reclasificacionesPendientes().length }})
                            </p>
                            <p class="text-[12.5px] text-[#713f12] dark:text-[#fef08a]/85">
                              La IA detectó categorías cuya clasificación o tipo (ganancia/gasto) no coincide con su nombre.
                            </p>
                          </div>
                          <button
                            type="button"
                            (click)="abrirModalReclasificacion()"
                            class="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[#854d0e] px-4 text-[12.5px] font-semibold text-white hover:bg-[#713f12] dark:bg-[#fde047] dark:text-[#141108] dark:hover:bg-[#fef08a] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                          >
                            Catalogar todas bien ({{ reclasificacionesPendientes().length }})
                          </button>
                        </div>

                        <ul class="space-y-1.5 border-t border-[#ca8a04]/20 dark:border-[#facc15]/15 pt-2.5">
                          @for (rec of reclasificacionesPendientes(); track rec.categoriaId) {
                            <li class="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#713f12] dark:text-[#fef08a]">
                              <span class="font-medium text-[#161b22] dark:text-[#f3f4f6]">
                                {{ rec.nombreCategoria }}
                              </span>
                              <span class="text-[12px]">
                                {{ etiquetaTipoYClasificacion(rec.tipoActual, rec.clasificacionActual) }}
                                →
                                <strong class="font-semibold text-[#11663c] dark:text-[#4ade80]">
                                  {{ etiquetaTipoYClasificacion(rec.tipoSugerido, rec.clasificacionSugerida) }}
                                </strong>
                              </span>
                            </li>
                          }
                        </ul>
                      </div>
                    }

                    <div class="space-y-3.5">
                      @for (tarjeta of est.tarjetas; track $index) {
                        <section
                          class="rounded-r-[12px] rounded-l-[3px] border border-[#e6eaf0] dark:border-white/10 border-l-[3.5px] bg-[#fcfcfd] dark:bg-[#1a1c20] px-4 py-3.5"
                          [class]="clasesBordeIzquierdo(tarjeta.nivel)"
                        >
                          <div class="flex items-center justify-between gap-2">
                            <span
                              class="inline-flex items-center gap-1.5 text-[11.5px] font-semibold"
                              [class]="clasesEtiquetaNivel(tarjeta.nivel)"
                            >
                              <span
                                class="h-1.5 w-1.5 rounded-full"
                                [class]="clasesPuntoNivel(tarjeta.nivel)"
                                aria-hidden="true"
                              ></span>
                              {{ etiquetaNivel(tarjeta.nivel) }}
                            </span>

                            <span class="cifras-tabulares text-[11px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                              Comentario {{ $index + 1 }}
                            </span>
                          </div>

                          @if (tarjeta.titulo) {
                            <h3 class="mt-1 text-[14.5px] font-semibold leading-snug text-[#161b22] dark:text-[#f3f4f6]">
                              {{ tarjeta.titulo }}
                            </h3>
                          }

                          @if (tarjeta.resumen) {
                            <p class="mt-1.5 text-[13.5px] leading-[1.65] text-[#374151] dark:text-[#d1d5db]">
                              {{ tarjeta.resumen }}
                            </p>
                          }

                          @if (tarjeta.puntos.length > 0) {
                            <ul class="mt-2.5 space-y-1.5 border-t border-[#eef2f7] dark:border-white/8 pt-2.5">
                              @for (punto of tarjeta.puntos; track $index) {
                                <li class="flex items-start gap-2 text-[13px] leading-[1.6] text-[#4b5563] dark:text-[#b4bcc6]">
                                  <span class="select-none text-[#8c95a0] dark:text-[#6e7681]" aria-hidden="true">—</span>
                                  <span>{{ punto }}</span>
                                </li>
                              }
                            </ul>
                          }

                          @if (tarjeta.referencias?.length) {
                            <div class="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#eef2f7] dark:border-white/8 pt-2.5">
                              <span class="text-[11px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                                Referencia:
                              </span>
                              @for (ref of tarjeta.referencias; track ref.nombre) {
                                <a
                                  [href]="ref.url"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="inline-flex items-center gap-1 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-2.5 py-0.5 text-[11px] font-medium text-[#1e62ec] dark:text-[#7fb1ff] hover:border-[#1e62ec]/40 dark:hover:border-[#5a96ff]/40 hover:bg-[#f4f8ff] dark:hover:bg-[#5a96ff]/15 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                                >
                                  <span>{{ ref.nombre }} · {{ ref.fuente }}</span>
                                  <svg class="h-2.5 w-2.5 shrink-0 opacity-75" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                                  </svg>
                                </a>
                              }
                            </div>
                          }
                        </section>
                      }
                    </div>
                  </article>
                } @else {
                  <div class="whitespace-pre-line text-[14px] leading-[1.7] text-[#161b22] dark:text-[#e5e7eb]">
                    {{ resultado.texto }}
                  </div>
                }
              </div>
            } @else {
              <div class="rounded-[22px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-6 sm:p-8 space-y-5">
                <div class="flex items-start gap-3.5">
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f4f8ff] dark:bg-[#5a96ff]/15 text-[#1e62ec] dark:text-[#7fb1ff]">
                    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
                      />
                    </svg>
                  </div>
                  <div class="space-y-1.5">
                    <h2 class="text-[17px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                      {{ opcionSeleccionada().titulo }}
                    </h2>
                    <p class="text-[13px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">
                      {{ opcionSeleccionada().pregunta }}
                    </p>
                    <p class="text-[13.5px] leading-[1.6] text-[#57606a] dark:text-[#a3abb5]">
                      Aún no has generado este enfoque para <strong class="font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ persona.nombre }}</strong>.
                      La IA leerá tu presupuesto en modo solo lectura y guardará el resultado aquí para futuras consultas.
                    </p>
                  </div>
                </div>

                <div class="rounded-[14px] border border-[#eef2f7] dark:border-white/8 bg-[#f8fafc] dark:bg-[#1a1c20] p-4 space-y-1.5">
                  <p class="text-[12px] font-semibold uppercase tracking-wide text-[#1e62ec] dark:text-[#7fb1ff]">
                    ¿Qué evaluará la IA?
                  </p>
                  <p class="text-[13.5px] leading-[1.6] text-[#374151] dark:text-[#d1d5db]">
                    {{ opcionSeleccionada().resumenAccion }}
                  </p>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span class="text-[12px] text-[#656d76] dark:text-[#8c95a0]">
                    Modo solo lectura · No modifica tus categorías ni cuentas
                  </span>

                  <button
                    type="button"
                    (click)="generarAnalisis()"
                    [disabled]="!servicioGemini.tieneApiKey() || servicioGemini.cargandoRespuesta()"
                    class="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  >
                    @if (servicioGemini.cargandoRespuesta()) {
                      <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                      <span>Analizando...</span>
                    } @else {
                      <span>Generar análisis ahora</span>
                    }
                  </button>
                </div>
              </div>
            }
          </section>
        </div>
      </div>
    } @else {
      <div class="rounded-[24px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-10 text-center space-y-3">
        <p class="text-[15px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
          No hay una billetera activa seleccionada
        </p>
        <p class="text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
          Crea o selecciona una billetera para generar análisis financieros con IA.
        </p>
        <button
          type="button"
          (click)="solicitarNuevaPersona.emit()"
          class="inline-flex min-h-[40px] items-center rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Crear billetera
        </button>
      </div>
    }

    <app-modal-dialogo
      [abierto]="modalConfirmarReclasificacionAbierto()"
      titulo="Confirmar recatalogación"
      subtitulo="Revisa los cambios que se aplicarán a tus categorías."
      tamano="lg"
      (cerrado)="cerrarModalReclasificacion()"
    >
      <div class="space-y-3">
        @for (rec of reclasificacionesPendientes(); track rec.categoriaId) {
          <div class="rounded-[14px] border border-[#e6eaf0] dark:border-white/10 bg-[#f8fafc] dark:bg-[#1a1c20] p-3.5 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                {{ rec.nombreCategoria }}
              </span>
              <span class="inline-flex items-center gap-1.5 text-[12px]">
                <span class="rounded-full bg-[#eef2f7] dark:bg-white/10 px-2 py-0.5 text-[#57606a] dark:text-[#a3abb5]">
                  {{ etiquetaTipoYClasificacion(rec.tipoActual, rec.clasificacionActual) }}
                </span>
                <span class="text-[#8c95a0]" aria-hidden="true">→</span>
                <span class="rounded-full bg-[#e6f7ee] dark:bg-[#38b876]/15 px-2 py-0.5 font-semibold text-[#11663c] dark:text-[#4ade80]">
                  {{ etiquetaTipoYClasificacion(rec.tipoSugerido, rec.clasificacionSugerida) }}
                </span>
              </span>
            </div>
            <p class="text-[12.5px] leading-[1.5] text-[#57606a] dark:text-[#a3abb5]">
              {{ rec.motivo }}
            </p>
          </div>
        }
      </div>

      <div
        footer
        class="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 bg-[#fafbfc] dark:bg-[#131417] px-6 py-3.5 rounded-b-[24px]"
      >
        <button
          type="button"
          (click)="cerrarModalReclasificacion()"
          [disabled]="aplicandoReclasificacion()"
          class="inline-flex min-h-[38px] items-center rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13px] font-medium text-[#57606a] dark:text-[#a3abb5] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Cancelar
        </button>

        <button
          type="button"
          (click)="confirmarReclasificacionMasiva()"
          [disabled]="aplicandoReclasificacion() || reclasificacionesPendientes().length === 0"
          class="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#1e62ec] px-4.5 text-[13px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          @if (aplicandoReclasificacion()) {
            <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
            <span>Aplicando...</span>
          } @else {
            <span>Aplicar cambios ({{ reclasificacionesPendientes().length }})</span>
          }
        </button>
      </div>
    </app-modal-dialogo>
  `,
})
export class AnalisisIaComponent {
  readonly servicioGemini = inject(GeminiIaService);
  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly solicitarConfigurarIa = output<void>();
  readonly solicitarNuevaPersona = output<void>();

  readonly opcionesAnalisis = OPCIONES_ANALISIS_IA;
  readonly modalConfirmarReclasificacionAbierto = signal<boolean>(false);
  readonly aplicandoReclasificacion = signal<boolean>(false);

  readonly opcionSeleccionada = computed(
    () =>
      this.opcionesAnalisis.find((o) => o.id === this.servicioGemini.tipoAnalisisSeleccionado()) ??
      this.opcionesAnalisis[0],
  );

  readonly analisisGuardadoActual = computed(() => {
    const persona = this.servicioPresupuesto.personaActiva();
    const tipo = this.servicioGemini.tipoAnalisisSeleccionado();
    this.servicioGemini.historial();
    return this.servicioGemini.obtenerAnalisisGuardado(persona?.id, tipo);
  });

  readonly reclasificacionesPendientes = computed<SugerenciaReclasificacionIa[]>(() => {
    const sugeridas = this.analisisGuardadoActual()?.estructurado?.reclasificaciones ?? [];
    if (sugeridas.length === 0) return [];

    const categoriasActuales = new Map(
      this.servicioPresupuesto.categoriasPersonaActiva().map((c) => [c.id, c]),
    );

    const pendientes: SugerenciaReclasificacionIa[] = [];
    for (const sug of sugeridas) {
      const cat = categoriasActuales.get(sug.categoriaId);
      if (!cat) continue;
      if (cat.tipo === sug.tipoSugerido && cat.clasificacion === sug.clasificacionSugerida) {
        continue;
      }
      pendientes.push({
        ...sug,
        nombreCategoria: cat.nombre,
        tipoActual: cat.tipo,
        clasificacionActual: cat.clasificacion,
      });
    }
    return pendientes;
  });

  readonly totalGuardados = computed(() => {
    const persona = this.servicioPresupuesto.personaActiva();
    if (!persona) return 0;
    this.servicioGemini.historial();
    return this.opcionesAnalisis.filter(
      (o) => this.servicioGemini.obtenerAnalisisGuardado(persona.id, o.id) !== null,
    ).length;
  });

  readonly cargandoOpcionActual = computed(
    () =>
      this.servicioGemini.cargandoRespuesta() &&
      this.servicioGemini.cargandoTipoAnalisis() === this.servicioGemini.tipoAnalisisSeleccionado(),
  );

  obtenerGuardadoPorTipo(tipo: TipoAnalisisIa): ResultadoAnalisisIa | null {
    const persona = this.servicioPresupuesto.personaActiva();
    this.servicioGemini.historial();
    return this.servicioGemini.obtenerAnalisisGuardado(persona?.id, tipo);
  }

  obtenerPreviewTexto(resultado: ResultadoAnalisisIa): string {
    if (resultado.estructurado?.introduccion) {
      return resultado.estructurado.introduccion;
    }
    const primeraTarjeta = resultado.estructurado?.tarjetas[0];
    if (primeraTarjeta?.resumen) {
      return primeraTarjeta.resumen;
    }
    return resultado.texto;
  }

  formatearFechaCorta(fechaIso: string): string {
    const fecha = new Date(fechaIso);
    if (Number.isNaN(fecha.getTime())) return '';
    return new Intl.DateTimeFormat('es-CL', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(fecha);
  }

  formatearFechaCompleta(fechaIso: string): string {
    const fecha = new Date(fechaIso);
    if (Number.isNaN(fecha.getTime())) return '';
    return new Intl.DateTimeFormat('es-CL', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(fecha);
  }

  generarAnalisis(): void {
    if (this.servicioGemini.cargandoRespuesta() || !this.servicioGemini.tieneApiKey()) return;

    this.servicioGemini
      .iniciarAnalisisPresupuesto(this.servicioGemini.tipoAnalisisSeleccionado())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  cancelarAnalisis(): void {
    this.servicioGemini.cancelarAnalisis();
  }

  abrirModalReclasificacion(): void {
    if (this.reclasificacionesPendientes().length === 0) return;
    this.modalConfirmarReclasificacionAbierto.set(true);
  }

  cerrarModalReclasificacion(): void {
    if (this.aplicandoReclasificacion()) return;
    this.modalConfirmarReclasificacionAbierto.set(false);
  }

  confirmarReclasificacionMasiva(): void {
    const pendientes = this.reclasificacionesPendientes();
    if (this.aplicandoReclasificacion() || pendientes.length === 0) return;

    this.aplicandoReclasificacion.set(true);
    this.servicioPresupuesto
      .reclasificarCategoriasMasivo(
        pendientes.map((p) => ({
          categoriaId: p.categoriaId,
          tipo: p.tipoSugerido,
          clasificacion: p.clasificacionSugerida,
        })),
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.modalConfirmarReclasificacionAbierto.set(false);
          }
        }),
        finalize(() => this.aplicandoReclasificacion.set(false)),
      )
      .subscribe();
  }

  etiquetaTipoYClasificacion(
    tipo: TipoCategoria,
    clasificacion?: ClasificacionCategoria,
  ): string {
    const etiquetaTipo = tipo === 'suma' ? 'Ganancia' : 'Gasto';
    if (!clasificacion) return etiquetaTipo;
    const plantilla = this.servicioPresupuesto.obtenerPlantilla(clasificacion);
    return plantilla ? `${etiquetaTipo} · ${plantilla.etiqueta}` : etiquetaTipo;
  }

  etiquetaNivel(nivel: NivelTarjetaIa): string {
    switch (nivel) {
      case 'positivo':
        return 'Bien';
      case 'advertencia':
        return 'Advertencia';
      case 'grave':
        return 'Crítico';
      case 'info':
        return 'Sugerencia';
    }
  }

  clasesBordeIzquierdo(nivel: NivelTarjetaIa): string {
    switch (nivel) {
      case 'positivo':
        return 'border-l-[#157f4b] dark:border-l-[#38b876]';
      case 'advertencia':
        return 'border-l-[#ca8a04] dark:border-l-[#facc15]';
      case 'grave':
        return 'border-l-[#c4242a] dark:border-l-[#e5566f]';
      case 'info':
        return 'border-l-[#1e62ec] dark:border-l-[#5a96ff]';
    }
  }

  clasesEtiquetaNivel(nivel: NivelTarjetaIa): string {
    switch (nivel) {
      case 'positivo':
        return 'text-[#11663c] dark:text-[#4ade80]';
      case 'advertencia':
        return 'text-[#925808] dark:text-[#fde047]';
      case 'grave':
        return 'text-[#9e1c22] dark:text-[#fca5a5]';
      case 'info':
        return 'text-[#1e62ec] dark:text-[#7fb1ff]';
    }
  }

  clasesPuntoNivel(nivel: NivelTarjetaIa): string {
    switch (nivel) {
      case 'positivo':
        return 'bg-[#157f4b] dark:bg-[#4ade80]';
      case 'advertencia':
        return 'bg-[#ca8a04] dark:bg-[#fde047]';
      case 'grave':
        return 'bg-[#c4242a] dark:bg-[#fca5a5]';
      case 'info':
        return 'bg-[#1e62ec] dark:bg-[#7fb1ff]';
    }
  }
}
