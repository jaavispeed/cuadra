import { Component, DestroyRef, computed, effect, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize, tap } from 'rxjs';
import { CategoriaPresupuesto, CuentaAhorro } from '../../models/presupuesto.model';
import { PresupuestoService } from '../../services/presupuesto.service';
import { ModalDialogoComponent } from '../../shared/modal-dialogo/modal-dialogo.component';
import { FormatoMonedaPipe } from '../../shared/pipes/formato-moneda.pipe';
import {
  aplicarFormatoMontoEnEvento,
  formatearMontoInputDesdeNumero,
  parsearMontoInput,
} from '../../shared/utilidades/formato-monto-input';
import { ModalCategoriaComponent } from '../dashboard/modal-categoria/modal-categoria.component';

type FiltroTipoCategoria = 'todas' | 'suma' | 'resta';

@Component({
  selector: 'app-categorias-presupuesto',
  imports: [
    FormsModule,
    FormatoMonedaPipe,
    ModalCategoriaComponent,
    ModalDialogoComponent,
  ],
  template: `
    @if (resumen(); as res) {
      <div class="animar-entrada space-y-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
              Categorías y ahorro
            </h1>
            <p class="mt-0.5 text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
              Edita tus ingresos, gastos fijos y el saldo acumulado de {{ res.persona.nombre }}.
            </p>
          </div>
        </div>

        <section
          class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a]"
          aria-labelledby="titulo-lista-categorias"
        >
          <div class="space-y-4 border-b border-[#eef2f7] dark:border-white/8 px-6 py-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="titulo-lista-categorias"
                  class="text-[17px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                >
                  Categorías mensuales
                </h2>
                <p class="mt-0.5 text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                  Pausa cualquiera para simular sin borrar tus datos.
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                @if (categoriasTotales().length > 0) {
                  <button
                    type="button"
                    (click)="regenerarColores()"
                    [disabled]="regenerandoColores()"
                    aria-label="Regenerar colores de todas las categorías"
                    class="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-3.5 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.08] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  >
                    @if (regenerandoColores()) {
                      <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                      <span>Aplicando...</span>
                    } @else {
                      <svg class="h-3.5 w-3.5 text-[#57606a] dark:text-[#a3abb5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Regenerar colores</span>
                    }
                  </button>
                }

                <button
                  type="button"
                  (click)="abrirNuevaCategoria()"
                  class="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#1e62ec] px-4 text-[13px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 transition-[transform,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
                  </svg>
                  <span>Nueva categoría</span>
                </button>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2.5">
              @if (categoriasTotales().length > 0) {
                <div class="relative min-w-[200px] flex-1">
                  <label for="buscador-categorias" class="sr-only">
                    Buscar categoría por nombre o clasificación
                  </label>
                  <svg
                    class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#656d76] dark:text-[#8c95a0]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M20 20l-3.5-3.5" />
                  </svg>
                  <input
                    id="buscador-categorias"
                    type="search"
                    name="busquedaCategorias"
                    [ngModel]="busquedaCategorias()"
                    (ngModelChange)="alCambiarBusqueda($event)"
                    placeholder="Buscar categoría o clasificación..."
                    class="min-h-[38px] w-full rounded-full border border-[#e6eaf0] dark:border-white/10 bg-[#f8fafc] dark:bg-[#1e2025] pl-9 pr-9 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus:bg-white dark:focus:bg-[#1e2025] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  />
                  @if (busquedaCategorias().trim()) {
                    <button
                      type="button"
                      (click)="alCambiarBusqueda('')"
                      aria-label="Limpiar búsqueda de categorías"
                      class="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#57606a] dark:text-[#a3abb5] hover:bg-[#e6eaf0] dark:hover:bg-white/10 hover:text-[#161b22] dark:hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 6l12 12M18 6l-12 12" />
                      </svg>
                    </button>
                  }
                </div>
              }

              <div
                class="inline-flex shrink-0 rounded-full bg-[#f5f7fa] dark:bg-[#1e2025] p-1"
                role="group"
                aria-label="Filtrar categorías por tipo"
              >
                <button
                  type="button"
                  (click)="cambiarFiltro('todas')"
                  [attr.aria-pressed]="filtroTipo() === 'todas'"
                  class="min-h-[32px] rounded-full px-3 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    filtroTipo() === 'todas'
                      ? 'bg-white dark:bg-[#2a2d34] text-[#161b22] dark:text-[#f3f4f6]'
                      : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white'
                  "
                >
                  Todas ({{ categoriasTotales().length }})
                </button>
                <button
                  type="button"
                  (click)="cambiarFiltro('suma')"
                  [attr.aria-pressed]="filtroTipo() === 'suma'"
                  class="min-h-[32px] rounded-full px-3 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    filtroTipo() === 'suma'
                      ? 'bg-white dark:bg-[#2a2d34] text-[#157f4b] dark:text-[#4ade80]'
                      : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#157f4b] dark:hover:text-[#4ade80]'
                  "
                >
                  Ganancias
                </button>
                <button
                  type="button"
                  (click)="cambiarFiltro('resta')"
                  [attr.aria-pressed]="filtroTipo() === 'resta'"
                  class="min-h-[32px] rounded-full px-3 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    filtroTipo() === 'resta'
                      ? 'bg-white dark:bg-[#2a2d34] text-[#161b22] dark:text-[#f3f4f6]'
                      : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white'
                  "
                >
                  Gastos
                </button>
              </div>
            </div>
          </div>

          @if (categoriasFiltradas().length === 0) {
            <div class="px-6 py-12 text-center">
              <p class="text-[14px] text-[#57606a] dark:text-[#a3abb5]">
                @if (categoriasTotales().length === 0) {
                  Aún no tienes categorías registradas. Agrega la primera para armar tu presupuesto.
                } @else if (busquedaCategorias().trim()) {
                  No encontramos categorías para "{{ busquedaCategorias().trim() }}".
                } @else {
                  No hay categorías bajo este filtro.
                }
              </p>
              @if (busquedaCategorias().trim()) {
                <button
                  type="button"
                  (click)="alCambiarBusqueda('')"
                  class="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  Limpiar búsqueda
                </button>
              } @else {
                <button
                  type="button"
                  (click)="abrirNuevaCategoria()"
                  class="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  Agregar categoría
                </button>
              }
            </div>
          } @else {
            <ul class="divide-y divide-[#eef2f7] dark:divide-white/6">
              @for (cat of categoriasPaginadas(); track cat.id) {
                <li
                  class="flex flex-col gap-2.5 px-5 py-4 transition-opacity duration-150 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6"
                  [class.opacity-50]="!cat.activa"
                >
                  <div class="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      class="h-3 w-3 shrink-0 rounded-full"
                      [style.background-color]="cat.color"
                      aria-hidden="true"
                    ></span>
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="truncate text-[14.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                          {{ cat.nombre }}
                        </span>
                        @if (etiquetaClasificacion(cat); as etiqueta) {
                          <span
                            class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                            [class]="
                              servicioPresupuesto.esCategoriaAhorro(cat)
                                ? 'bg-[#eef4ff] text-[#1e62ec] dark:bg-[#5a96ff]/16 dark:text-[#7fb1ff]'
                                : 'bg-[#f5f7fa] text-[#57606a] dark:bg-white/8 dark:text-[#a3abb5]'
                            "
                          >
                            {{ etiqueta }}
                          </span>
                        }
                        @if (!cat.activa) {
                          <span
                            class="rounded-full bg-[#eef2f7] dark:bg-white/10 px-2 py-0.5 text-[11px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                          >
                            Pausada
                          </span>
                        }
                      </div>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-3 pl-6 sm:justify-end sm:pl-0">
                    <span
                      class="cifras-tabulares text-[15px] font-semibold"
                      [class]="
                        cat.tipo === 'suma'
                          ? 'text-[#157f4b] dark:text-[#4ade80]'
                          : 'text-[#161b22] dark:text-[#f3f4f6]'
                      "
                    >
                      @if (cat.tipo === 'suma') {
                        {{ ocultarGanancias() ? '••••••' : (cat.monto | formatoMoneda: true) }}
                      } @else if (servicioPresupuesto.esCategoriaAhorro(cat)) {
                        {{ ocultarAhorro() ? '••••••' : '-' + (cat.monto | formatoMoneda) }}
                      } @else {
                        {{ ocultarGastos() ? '••••••' : '-' + (cat.monto | formatoMoneda) }}
                      }
                    </span>

                    <button
                      type="button"
                      role="switch"
                      [attr.aria-checked]="cat.activa"
                      [attr.aria-label]="(cat.activa ? 'Pausar ' : 'Activar ') + cat.nombre"
                      (click)="alternarCategoria(cat)"
                      [disabled]="procesandoId() === cat.id"
                      class="relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec] disabled:opacity-50"
                      [class]="
                        cat.activa
                          ? 'bg-[#157f4b] dark:bg-[#38b876]'
                          : 'bg-[#d3d9e2] dark:bg-white/20'
                      "
                    >
                      <span
                        class="h-5 w-5 rounded-full bg-white transition-transform duration-150"
                        [class.translate-x-4]="cat.activa"
                      ></span>
                    </button>

                    <button
                      type="button"
                      (click)="editarCategoria(cat)"
                      [attr.aria-label]="'Editar ' + cat.nombre"
                      class="flex h-8 w-8 items-center justify-center rounded-full text-[#57606a] dark:text-[#a3abb5] hover:bg-[#eef2f7] dark:hover:bg-white/10 hover:text-[#161b22] dark:hover:text-white active:scale-95 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M16.862 3.487a2.1 2.1 0 112.97 2.97L7.5 18.79 3 20l1.21-4.5L16.862 3.487z"
                        />
                      </svg>
                    </button>

                    <button
                      type="button"
                      (click)="solicitarEliminarCategoria(cat)"
                      [attr.aria-label]="'Eliminar ' + cat.nombre"
                      class="flex h-8 w-8 items-center justify-center rounded-full text-[#57606a] dark:text-[#a3abb5] hover:bg-[#ffedea] dark:hover:bg-[#e5566f]/20 hover:text-[#c4242a] dark:hover:text-[#fca5a5] active:scale-95 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M6 7h12m-9 0V5h6v2m-7 0v11a2 2 0 002 2h4a2 2 0 002-2V7"
                        />
                      </svg>
                    </button>
                  </div>
                </li>
              }
            </ul>

            @if (totalPaginasCategorias() > 1) {
              <div
                class="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef2f7] dark:border-white/8 px-6 py-3.5"
              >
                <span class="cifras-tabulares text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                  Mostrando {{ rangoInicioCategorias() }}–{{ rangoFinCategorias() }} de {{ categoriasFiltradas().length }}
                </span>

                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    (click)="cambiarPaginaCategorias(paginaCategoriasSegura() - 1)"
                    [disabled]="paginaCategoriasSegura() <= 1"
                    aria-label="Página anterior de categorías"
                    class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  >
                    Anterior
                  </button>
                  <span class="cifras-tabulares px-1.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                    {{ paginaCategoriasSegura() }} / {{ totalPaginasCategorias() }}
                  </span>
                  <button
                    type="button"
                    (click)="cambiarPaginaCategorias(paginaCategoriasSegura() + 1)"
                    [disabled]="paginaCategoriasSegura() >= totalPaginasCategorias()"
                    aria-label="Página siguiente de categorías"
                    class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            }
          }
        </section>

        <section
          class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a]"
          aria-labelledby="titulo-ahorro-cuentas"
        >
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef2f7] dark:border-white/8 px-6 py-5">
            <div>
              <h2
                id="titulo-ahorro-cuentas"
                class="text-[17px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
              >
                Mi ahorro acumulado
              </h2>
              <p class="mt-0.5 text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                Registra el saldo actual de tus cuentas y su rentabilidad anual.
              </p>
            </div>

            <button
              type="button"
              (click)="alternarFormCuenta()"
              class="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold active:scale-97 transition-[transform,background-color,color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              [class]="
                mostrandoFormCuenta()
                  ? 'border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.08]'
                  : 'bg-[#1e62ec] text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff]'
              "
            >
              @if (!mostrandoFormCuenta()) {
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
                </svg>
                <span>Agregar cuenta</span>
              } @else {
                <span>Cerrar formulario</span>
              }
            </button>
          </div>

          <div class="grid grid-cols-1 gap-4 px-6 pt-5 lg:grid-cols-12">
            <div class="rounded-[18px] border border-[#eef2f7] bg-[#f8fafc] dark:border-white/8 dark:bg-[#1e2025]/60 p-4 lg:col-span-5">
              <p class="text-[12.5px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                Saldo total guardado
              </p>
              <p class="cifras-tabulares mt-1 text-[28px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6] leading-tight">
                {{ ocultarAhorro() ? '••••••' : (totalAhorroCuentas() | formatoMoneda) }}
              </p>
              @if (totalInteresCuentas() > 0) {
                <p class="mt-1.5 text-[12.5px] text-[#11663c] dark:text-[#4ade80]">
                  Genera
                  <span class="cifras-tabulares font-semibold">
                    {{
                      ocultarGanancias() || ocultarAhorro()
                        ? '••••••'
                        : '+' + (totalInteresCuentas() | formatoMoneda) + '/mes'
                    }}
                  </span>
                  en rendimientos (sumado a tus ganancias).
                </p>
              } @else {
                <p class="mt-1.5 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                  {{ cuentasAhorro().length }} {{ cuentasAhorro().length === 1 ? 'cuenta registrada' : 'cuentas registradas' }}
                </p>
              }
            </div>

            @if (ahorroAcumulado(); as proyAcum) {
              <div class="rounded-[18px] border border-[#1e62ec]/15 bg-[#f4f8ff] dark:border-[#5a96ff]/20 dark:bg-[#131b29] p-4 lg:col-span-7">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p class="text-[12.5px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">
                      En 12 meses alcanzarías
                    </p>
                    <p class="cifras-tabulares mt-1 text-[28px] font-semibold tracking-tight text-[#1e62ec] dark:text-[#7fb1ff] leading-tight">
                      {{ ocultarAhorro() ? '••••••' : (proyAcum.totalEn12Meses | formatoMoneda) }}
                    </p>
                  </div>

                  @if (proyAcum.todasCategoriasAhorro.length > 0) {
                    <button
                      type="button"
                      (click)="editandoAhorroAcumulado.update((v) => !v)"
                      [attr.aria-expanded]="editandoAhorroAcumulado()"
                      class="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#1e62ec]/25 dark:border-[#5a96ff]/30 bg-white/85 dark:bg-[#16171a]/70 px-3 text-[12px] font-medium text-[#1e62ec] dark:text-[#7fb1ff] hover:bg-white dark:hover:bg-[#1e2025] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    >
                      {{ editandoAhorroAcumulado() ? 'Listo' : 'Editar incluidos' }}
                    </button>
                  }
                </div>

                @if (proyAcum.todasCategoriasAhorro.length === 0) {
                  <p class="mt-2 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                    Clasifica una categoría como <strong class="font-medium text-[#161b22] dark:text-[#f3f4f6]">Ahorro fijo</strong> arriba para sumarla aquí.
                  </p>
                } @else {
                  <p class="cifras-tabulares mt-2 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                    @if (editandoAhorroAcumulado()) {
                      Elige qué ahorros fijos considerar (+{{ ocultarAhorro() ? '••••••' : (proyAcum.montoMensualSeleccionado | formatoMoneda) }}/mes):
                    } @else if (proyAcum.categoriasIncluidas.length > 0) {
                      Considerando +{{ ocultarAhorro() ? '••••••' : (proyAcum.montoMensualSeleccionado | formatoMoneda) }}/mes de:
                    } @else {
                      Sin ahorros fijos seleccionados (solo saldo actual).
                    }
                  </p>

                  <div class="mt-2.5 flex flex-wrap gap-1.5">
                    @if (editandoAhorroAcumulado()) {
                      @for (catAhorro of proyAcum.todasCategoriasAhorro; track catAhorro.id) {
                        @let activa = estaIncluidaEnAcumulado(catAhorro.id);
                        <button
                          type="button"
                          (click)="alternarIncluidoAcumulado(res.persona.id, catAhorro.id)"
                          [attr.aria-pressed]="activa"
                          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                          [class]="
                            activa
                              ? 'border-[#1e62ec] bg-[#1e62ec] text-white dark:border-[#5a96ff] dark:bg-[#5a96ff] dark:text-[#0d0e10]'
                              : 'border-[#d3d9e2] dark:border-white/15 bg-white/80 dark:bg-[#16171a] text-[#57606a] dark:text-[#a3abb5] hover:border-[#1e62ec]/40'
                          "
                        >
                          <span
                            class="h-2 w-2 rounded-full"
                            [style.background-color]="activa ? '#ffffff' : catAhorro.color"
                            aria-hidden="true"
                          ></span>
                          <span>{{ catAhorro.nombre }}</span>
                          <span class="cifras-tabulares opacity-85">
                            {{ ocultarAhorro() ? '••••' : (catAhorro.monto | formatoMoneda) }}
                          </span>
                        </button>
                      }
                    } @else {
                      @for (catInc of proyAcum.categoriasIncluidas; track catInc.id) {
                        <span class="inline-flex items-center gap-1.5 rounded-full border border-[#1e62ec]/15 dark:border-[#5a96ff]/25 bg-white/85 dark:bg-[#16171a]/75 px-2.5 py-1 text-[12px]">
                          <span class="h-2 w-2 rounded-full" [style.background-color]="catInc.color" aria-hidden="true"></span>
                          <span class="font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ catInc.nombre }}</span>
                          <span class="cifras-tabulares text-[#57606a] dark:text-[#a3abb5]">
                            {{ ocultarAhorro() ? '••••' : (catInc.monto | formatoMoneda) }}
                          </span>
                        </span>
                      }
                    }
                  </div>
                }
              </div>
            }
          </div>

          <div class="px-6 py-5">
            @if (cuentasAhorro().length === 0) {
              <div class="rounded-[18px] border border-dashed border-[#d3d9e2] dark:border-white/12 bg-[#f8fafc]/60 dark:bg-[#1e2025]/40 px-5 py-6 text-center">
                <p class="text-[13.5px] text-[#57606a] dark:text-[#a3abb5]">
                  Aún no tienes cuentas guardadas. Registra tu primera cuenta abajo para calcular tu ahorro acumulado y sus rendimientos.
                </p>
              </div>
            } @else {
              <ul class="space-y-3">
                @for (cuenta of cuentasAhorro(); track cuenta.id) {
                  @let rendimientoMes = rendimientoCuenta(cuenta);
                  <li
                    class="rounded-[18px] border border-[#eef2f7] dark:border-white/8 bg-[#f8fafc]/70 dark:bg-[#1e2025]/45 p-4"
                  >
                    <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
                      <div class="sm:col-span-5">
                        <label
                          [for]="'cta-nombre-' + cuenta.id"
                          class="block text-[11px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                        >
                          Cuenta
                        </label>
                        <input
                          [id]="'cta-nombre-' + cuenta.id"
                          type="text"
                          maxlength="40"
                          [value]="cuenta.nombre"
                          (change)="actualizarNombreCuenta(cuenta, $event)"
                          class="mt-1 min-h-[38px] w-full rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] px-3 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                        />
                      </div>

                      <div class="sm:col-span-3">
                        <label
                          [for]="'cta-tasa-' + cuenta.id"
                          class="block text-[11px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                        >
                          Rentabilidad anual
                        </label>
                        <div class="relative mt-1">
                          <input
                            [id]="'cta-tasa-' + cuenta.id"
                            type="number"
                            min="0"
                            max="1000"
                            step="0.1"
                            inputmode="decimal"
                            [value]="cuenta.tasaAnual ?? ''"
                            (input)="actualizarTasaCuentaEnVivo(cuenta, $event)"
                            (change)="confirmarTasaCuenta(cuenta, $event)"
                            placeholder="0"
                            class="cifras-tabulares min-h-[38px] w-full rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] pl-3 pr-11 text-right text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                          />
                          <span
                            class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11.5px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                            aria-hidden="true"
                          >
                            % an.
                          </span>
                        </div>
                      </div>

                      <div class="sm:col-span-3">
                        <label
                          [for]="'cta-saldo-' + cuenta.id"
                          class="block text-[11px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                        >
                          Saldo actual
                        </label>
                        <div class="relative mt-1">
                          <span
                            class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                            aria-hidden="true"
                          >
                            $
                          </span>
                          <input
                            [id]="'cta-saldo-' + cuenta.id"
                            type="text"
                            inputmode="numeric"
                            autocomplete="off"
                            [value]="ocultarAhorro() ? '••••••' : formatearCuentaMonto(cuenta.monto)"
                            [disabled]="ocultarAhorro()"
                            (input)="actualizarSaldoCuentaEnVivo(cuenta, $event)"
                            (change)="confirmarSaldoCuenta(cuenta, $event)"
                            (blur)="asegurarSaldoCuenta(cuenta, $event)"
                            [attr.aria-label]="'Saldo guardado en ' + cuenta.nombre"
                            class="cifras-tabulares min-h-[38px] w-full rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] pl-6 pr-3 text-right text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec] disabled:opacity-60"
                          />
                        </div>
                      </div>

                      <div class="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          (click)="eliminarCuentaAhorro(cuenta)"
                          [attr.aria-label]="'Eliminar cuenta ' + cuenta.nombre"
                          title="Eliminar cuenta"
                          class="flex h-9 w-9 items-center justify-center rounded-full text-[#57606a] dark:text-[#a3abb5] hover:bg-[#ffedea] dark:hover:bg-[#e5566f]/20 hover:text-[#c4242a] dark:hover:text-[#fca5a5] active:scale-95 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                        >
                          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 7h12m-9 0V5h6v2m-7 0v11a2 2 0 002 2h4a2 2 0 002-2V7" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    @if (rendimientoMes > 0) {
                      <p class="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#e6f7ee] dark:bg-[#38b876]/15 px-2.5 py-0.5 text-[11.5px] font-medium text-[#11663c] dark:text-[#4ade80]">
                        Rinde
                        <span class="cifras-tabulares font-semibold">
                          {{
                            ocultarGanancias() || ocultarAhorro()
                              ? '••••••'
                              : '+' + (rendimientoMes | formatoMoneda) + '/mes'
                          }}
                        </span>
                        ({{ cuenta.tasaAnual }}% anual) · Sumado a ganancias
                      </p>
                    }
                  </li>
                }
              </ul>
            }
          </div>

          @if (cuentasAhorro().length === 0 || mostrandoFormCuenta()) {
            <form
              (ngSubmit)="guardarNuevaCuenta()"
              novalidate
              class="rounded-b-[24px] border-t border-[#eef2f7] dark:border-white/8 bg-[#f8fafc] dark:bg-[#1e2025]/60 px-6 py-5"
            >
              <p class="text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                Nueva cuenta de ahorro
              </p>

              <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div class="sm:col-span-5">
                  <label for="nueva-cuenta-nombre" class="block text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                    Nombre de cuenta
                  </label>
                  <input
                    id="nueva-cuenta-nombre"
                    name="nuevaCuentaNombre"
                    type="text"
                    maxlength="40"
                    [ngModel]="nuevaCuentaNombre()"
                    (ngModelChange)="nuevaCuentaNombre.set($event)"
                    placeholder="Ej. Mach, Fintual, Cuenta 2"
                    class="mt-1 min-h-[40px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#16171a] px-3 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  />
                </div>

                <div class="sm:col-span-3">
                  <label for="nueva-cuenta-tasa" class="block text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                    Rentabilidad anual (%)
                  </label>
                  <div class="relative mt-1">
                    <input
                      id="nueva-cuenta-tasa"
                      name="nuevaCuentaTasa"
                      type="number"
                      min="0"
                      max="1000"
                      step="0.1"
                      inputmode="decimal"
                      [ngModel]="nuevaCuentaTasaTexto()"
                      (ngModelChange)="nuevaCuentaTasaTexto.set($event)"
                      placeholder="6"
                      class="cifras-tabulares min-h-[40px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#16171a] pl-3 pr-11 text-right text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    />
                    <span
                      class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11.5px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                      aria-hidden="true"
                    >
                      % an.
                    </span>
                  </div>
                </div>

                <div class="sm:col-span-4">
                  <label for="nueva-cuenta-monto" class="block text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                    Saldo guardado
                  </label>
                  <div class="relative mt-1">
                    <span
                      class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                      aria-hidden="true"
                    >
                      $
                    </span>
                    <input
                      id="nueva-cuenta-monto"
                      name="nuevaCuentaMonto"
                      type="text"
                      inputmode="numeric"
                      autocomplete="off"
                      [value]="nuevaCuentaMontoTexto()"
                      (input)="alEscribirNuevaCuentaMonto($event)"
                      placeholder="7.000.000"
                      class="cifras-tabulares min-h-[40px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#16171a] pl-6 pr-3 text-right text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                    />
                  </div>
                </div>
              </div>

              <div class="mt-4 flex items-center justify-end gap-2">
                @if (cuentasAhorro().length > 0) {
                  <button
                    type="button"
                    (click)="alternarFormCuenta()"
                    class="min-h-[38px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#eef2f7] dark:hover:bg-white/[0.08] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  >
                    Cancelar
                  </button>
                }
                <button
                  type="submit"
                  [disabled]="guardandoCuenta()"
                  class="inline-flex min-h-[38px] items-center justify-center rounded-full bg-[#1e62ec] px-5 text-[13px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  Guardar cuenta
                </button>
              </div>
            </form>
          }
        </section>
      </div>

      <app-modal-categoria
        [abierto]="modalCategoriaAbierto()"
        [personaId]="res.persona.id"
        [categoriaEditar]="categoriaEnEdicion()"
        [clasificacionInicial]="null"
        (cerrado)="cerrarModalCategoria()"
      />

      <app-modal-dialogo
        [abierto]="categoriaAEliminar() !== null"
        titulo="Eliminar categoría"
        [subtitulo]="subtituloEliminarCategoria()"
        tamano="sm"
        (cerrado)="categoriaAEliminar.set(null)"
      >
        <p class="text-[14px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
          Esta acción no se puede deshacer. Si solo quieres probar un escenario, puedes pausarla con el interruptor.
        </p>

        <div
          footer
          class="flex items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 px-6 py-4"
        >
          <button
            type="button"
            autofocus
            (click)="categoriaAEliminar.set(null)"
            [disabled]="eliminando()"
            class="min-h-[40px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            Cancelar
          </button>

          <button
            type="button"
            (click)="confirmarEliminarCategoria()"
            [disabled]="eliminando()"
            class="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#c4242a] px-4 text-[13.5px] font-medium text-white hover:bg-[#a61b20] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            @if (eliminando()) {
              <span class="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
              <span>Eliminando...</span>
            } @else {
              <span>Eliminar</span>
            }
          </button>
        </div>
      </app-modal-dialogo>
    } @else {
      <section
        class="animar-entrada mx-auto my-8 max-w-md rounded-[26px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-7 text-center"
      >
        <h1 class="text-[20px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
          Primero crea una billetera
        </h1>
        <p class="mt-2 text-[14px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
          Necesitas un perfil activo para registrar tus categorías y cuentas de ahorro.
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
export class CategoriasPresupuestoComponent {
  readonly solicitarNuevaPersona = output<void>();

  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resumen = this.servicioPresupuesto.resumenPersonaActiva;
  readonly categoriasTotales = this.servicioPresupuesto.categoriasPersonaActiva;
  readonly cuentasAhorro = this.servicioPresupuesto.cuentasAhorroPersonaActiva;
  readonly totalAhorroCuentas = this.servicioPresupuesto.totalAhorroCuentasPersonaActiva;
  readonly totalInteresCuentas = this.servicioPresupuesto.totalInteresCuentasPersonaActiva;
  readonly ahorroAcumulado = this.servicioPresupuesto.ahorroAcumuladoProyectadoPersonaActiva;
  readonly editandoAhorroAcumulado = signal<boolean>(false);
  readonly ocultarGanancias = this.servicioPresupuesto.ocultarGanancias;
  readonly ocultarGastos = this.servicioPresupuesto.ocultarGastos;
  readonly ocultarAhorro = this.servicioPresupuesto.ocultarAhorro;
  readonly tamanoPaginaCategorias = 6;

  readonly filtroTipo = signal<FiltroTipoCategoria>('todas');
  readonly busquedaCategorias = signal<string>('');
  readonly paginaCategorias = signal<number>(1);
  readonly modalCategoriaAbierto = signal<boolean>(false);
  readonly categoriaEnEdicion = signal<CategoriaPresupuesto | null>(null);
  readonly categoriaAEliminar = signal<CategoriaPresupuesto | null>(null);
  readonly procesandoId = signal<string | null>(null);
  readonly regenerandoColores = signal<boolean>(false);
  readonly eliminando = signal<boolean>(false);

  readonly mostrandoFormCuenta = signal<boolean>(false);
  readonly nuevaCuentaNombre = signal<string>('');
  readonly nuevaCuentaMontoTexto = signal<string>('');
  readonly nuevaCuentaTasaTexto = signal<string>('');
  readonly guardandoCuenta = signal<boolean>(false);

  readonly categoriasFiltradas = computed(() => {
    const filtro = this.filtroTipo();
    const consulta = this.normalizarTextoBusqueda(this.busquedaCategorias());
    const lista = this.categoriasTotales();

    return lista
      .filter((cat) => {
        if (filtro !== 'todas' && cat.tipo !== filtro) {
          return false;
        }
        if (!consulta) {
          return true;
        }
        const nombreNorm = this.normalizarTextoBusqueda(cat.nombre);
        const etiquetaNorm = this.normalizarTextoBusqueda(this.etiquetaClasificacion(cat) ?? '');
        return nombreNorm.includes(consulta) || etiquetaNorm.includes(consulta);
      })
      .sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, 'es'));
  });

  readonly totalPaginasCategorias = computed(() =>
    Math.max(1, Math.ceil(this.categoriasFiltradas().length / this.tamanoPaginaCategorias)),
  );

  readonly paginaCategoriasSegura = computed(() =>
    Math.min(this.paginaCategorias(), this.totalPaginasCategorias()),
  );

  readonly categoriasPaginadas = computed(() => {
    const inicio = (this.paginaCategoriasSegura() - 1) * this.tamanoPaginaCategorias;
    return this.categoriasFiltradas().slice(inicio, inicio + this.tamanoPaginaCategorias);
  });

  readonly rangoInicioCategorias = computed(() =>
    this.categoriasFiltradas().length === 0
      ? 0
      : (this.paginaCategoriasSegura() - 1) * this.tamanoPaginaCategorias + 1,
  );

  readonly rangoFinCategorias = computed(() =>
    Math.min(
      this.paginaCategoriasSegura() * this.tamanoPaginaCategorias,
      this.categoriasFiltradas().length,
    ),
  );

  readonly subtituloEliminarCategoria = computed(() => {
    const cat = this.categoriaAEliminar();
    return cat
      ? `Se eliminará "${cat.nombre}" y se recalculará tu saldo disponible.`
      : '';
  });

  constructor() {
    effect(() => {
      this.servicioPresupuesto.personaActivaId();
      this.paginaCategorias.set(1);
      this.busquedaCategorias.set('');
    });
  }

  cambiarFiltro(filtro: FiltroTipoCategoria): void {
    this.filtroTipo.set(filtro);
    this.paginaCategorias.set(1);
  }

  alCambiarBusqueda(valor: string): void {
    this.busquedaCategorias.set(valor);
    this.paginaCategorias.set(1);
  }

  private normalizarTextoBusqueda(texto: string): string {
    return texto
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  cambiarPaginaCategorias(nuevaPagina: number): void {
    const acotada = Math.max(1, Math.min(nuevaPagina, this.totalPaginasCategorias()));
    this.paginaCategorias.set(acotada);
  }

  abrirNuevaCategoria(): void {
    this.categoriaEnEdicion.set(null);
    this.modalCategoriaAbierto.set(true);
  }

  editarCategoria(categoria: CategoriaPresupuesto): void {
    this.categoriaEnEdicion.set(categoria);
    this.modalCategoriaAbierto.set(true);
  }

  cerrarModalCategoria(): void {
    this.modalCategoriaAbierto.set(false);
    this.categoriaEnEdicion.set(null);
  }

  etiquetaClasificacion(categoria: CategoriaPresupuesto): string | null {
    const clave = this.servicioPresupuesto.obtenerClasificacionEfectiva(categoria);
    if (clave === 'otro_gasto' || clave === 'ingreso_extra') {
      return null;
    }
    return this.servicioPresupuesto.obtenerPlantilla(clave)?.etiqueta ?? null;
  }

  alternarCategoria(categoria: CategoriaPresupuesto): void {
    if (this.procesandoId()) return;
    this.procesandoId.set(categoria.id);

    this.servicioPresupuesto
      .actualizarCategoria(categoria.id, { activa: !categoria.activa })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.procesandoId.set(null)),
      )
      .subscribe();
  }

  solicitarEliminarCategoria(categoria: CategoriaPresupuesto): void {
    this.categoriaAEliminar.set(categoria);
  }

  regenerarColores(): void {
    const personaId = this.resumen()?.persona.id;
    if (!personaId || this.regenerandoColores()) return;
    this.regenerandoColores.set(true);

    this.servicioPresupuesto
      .regenerarColoresCategorias(personaId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.regenerandoColores.set(false)),
      )
      .subscribe();
  }

  confirmarEliminarCategoria(): void {
    const objetivo = this.categoriaAEliminar();
    if (!objetivo || this.eliminando()) return;
    this.eliminando.set(true);

    this.servicioPresupuesto
      .eliminarCategoria(objetivo.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.categoriaAEliminar.set(null);
          }
        }),
        finalize(() => this.eliminando.set(false)),
      )
      .subscribe();
  }

  alternarFormCuenta(): void {
    this.mostrandoFormCuenta.update((actual) => !actual);
  }

  formatearCuentaMonto(monto: number): string {
    return formatearMontoInputDesdeNumero(monto);
  }

  alEscribirNuevaCuentaMonto(evento: Event): void {
    this.nuevaCuentaMontoTexto.set(aplicarFormatoMontoEnEvento(evento));
  }

  rendimientoCuenta(cuenta: CuentaAhorro): number {
    return this.servicioPresupuesto.calcularRendimientoMensualCuenta(cuenta);
  }

  estaIncluidaEnAcumulado(categoriaId: string): boolean {
    return (this.ahorroAcumulado()?.categoriasIncluidas ?? []).some((c) => c.id === categoriaId);
  }

  alternarIncluidoAcumulado(personaId: string, categoriaId: string): void {
    this.servicioPresupuesto
      .alternarCategoriaAhorroAcumulado(personaId, categoriaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  guardarNuevaCuenta(): void {
    const personaId = this.resumen()?.persona.id;
    if (!personaId || this.guardandoCuenta()) return;

    const nombre = this.nuevaCuentaNombre().trim();
    const monto = parsearMontoInput(this.nuevaCuentaMontoTexto()) ?? -1;
    const tasaBruta = this.nuevaCuentaTasaTexto().toString().trim();
    const tasaAnual = tasaBruta === '' ? 0 : Number(tasaBruta.replace(',', '.'));

    this.guardandoCuenta.set(true);
    this.servicioPresupuesto
      .agregarCuentaAhorro({ personaId, nombre, monto, tasaAnual })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.nuevaCuentaNombre.set('');
            this.nuevaCuentaMontoTexto.set('');
            this.nuevaCuentaTasaTexto.set('');
            this.mostrandoFormCuenta.set(false);
          }
        }),
        finalize(() => this.guardandoCuenta.set(false)),
      )
      .subscribe();
  }

  actualizarTasaCuentaEnVivo(cuenta: CuentaAhorro, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const valorStr = input.value.trim();
    const tasa = valorStr === '' ? 0 : Number(valorStr);
    if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1000) return;
    const tasaActual = cuenta.tasaAnual ?? 0;
    if (Math.round(tasa * 100) / 100 === tasaActual) return;
    this.servicioPresupuesto
      .actualizarCuentaAhorro(cuenta.id, { tasaAnual: tasa }, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  confirmarTasaCuenta(cuenta: CuentaAhorro, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const valorStr = input.value.trim();
    const tasa = valorStr === '' ? 0 : Number(valorStr);
    if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1000) {
      input.value = cuenta.tasaAnual ? String(cuenta.tasaAnual) : '';
      return;
    }
    this.servicioPresupuesto
      .actualizarCuentaAhorro(cuenta.id, { tasaAnual: tasa }, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  actualizarNombreCuenta(cuenta: CuentaAhorro, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const limpio = input.value.trim();
    if (!limpio) {
      input.value = cuenta.nombre;
      return;
    }
    if (limpio === cuenta.nombre) return;
    this.servicioPresupuesto
      .actualizarCuentaAhorro(cuenta.id, { nombre: limpio }, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  actualizarSaldoCuentaEnVivo(cuenta: CuentaAhorro, evento: Event): void {
    const formateado = aplicarFormatoMontoEnEvento(evento);
    const monto = parsearMontoInput(formateado);
    if (monto === null || monto === cuenta.monto) return;
    this.servicioPresupuesto
      .actualizarCuentaAhorro(cuenta.id, { monto }, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  confirmarSaldoCuenta(cuenta: CuentaAhorro, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const monto = parsearMontoInput(input.value);
    if (monto === null) return;
    this.servicioPresupuesto
      .actualizarCuentaAhorro(cuenta.id, { monto }, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  asegurarSaldoCuenta(cuenta: CuentaAhorro, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    if (parsearMontoInput(input.value) === null) {
      input.value = formatearMontoInputDesdeNumero(cuenta.monto);
    }
  }

  eliminarCuentaAhorro(cuenta: CuentaAhorro): void {
    this.servicioPresupuesto
      .eliminarCuentaAhorro(cuenta.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
