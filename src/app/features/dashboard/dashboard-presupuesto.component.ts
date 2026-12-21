import { Component, DestroyRef, computed, effect, inject, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize, tap } from 'rxjs';
import {
  CategoriaPresupuesto,
  ClasificacionCategoria,
  ProyeccionCalculada,
} from '../../models/presupuesto.model';
import { PresupuestoService } from '../../services/presupuesto.service';
import { BotonOcultarMontosComponent } from '../../shared/boton-ocultar-montos/boton-ocultar-montos.component';
import { GraficoAnilloDistribucionComponent } from '../../shared/graficos/grafico-anillo-distribucion.component';
import { FormatoMonedaPipe } from '../../shared/pipes/formato-moneda.pipe';
import { ModalCategoriaComponent } from './modal-categoria/modal-categoria.component';
import { ModalProyeccionComponent } from './modal-proyeccion/modal-proyeccion.component';

type VistaDistribucion = 'resta' | 'suma';
type WalletCarrusel = 'principal' | 'ahorro';

@Component({
  selector: 'app-dashboard-presupuesto',
  imports: [
    FormsModule,
    FormatoMonedaPipe,
    BotonOcultarMontosComponent,
    GraficoAnilloDistribucionComponent,
    ModalCategoriaComponent,
    ModalProyeccionComponent,
  ],
  template: `
    @if (resumen(); as res) {
      <div class="animar-entrada space-y-6">
        <section
          aria-roledescription="carrusel"
          aria-label="Tus tarjetas"
          class="carrusel-wallets-marco"
          (keydown.arrowleft)="cambiarWallet(-1)"
          (keydown.arrowright)="cambiarWallet(1)"
        >
          <div class="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              (click)="cambiarWallet(-1)"
              aria-label="Tarjeta anterior"
              class="relative z-10 flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white hover:border-[#cfd7e3] dark:hover:border-white/20 active:scale-95 transition-[transform,color,border-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6" />
              </svg>
            </button>

            <div
              class="carrusel-wallets min-w-0 flex-1"
              [attr.data-animar]="carruselAnimado() ? 'true' : null"
              (pointerdown)="iniciarDeslizamiento($event)"
              (pointerup)="terminarDeslizamiento($event)"
              (pointercancel)="cancelarDeslizamiento()"
            >
            <div
              class="carrusel-wallets-diapositiva"
              role="group"
              aria-roledescription="tarjeta"
              aria-label="1 de 2: Billetera mensual"
              [attr.data-posicion]="posicionWallet('principal')"
            >
              @if (walletActiva() !== 'principal') {
                <button
                  type="button"
                  (click)="seleccionarWallet('principal')"
                  aria-label="Mostrar Billetera mensual"
                  class="absolute inset-0 z-30 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                ></button>
              }
        <section
          aria-labelledby="titulo-billetera-mensual"
          class="tarjeta-giratoria-escena h-full"
          [attr.inert]="walletActiva() !== 'principal' ? '' : null"
        >
          <div
            class="tarjeta-giratoria-cuerpo h-full"
            [class.esta-volteada]="walletVolteada()"
          >
            <article
              class="tarjeta-giratoria-cara tarjeta-giratoria-frente group relative rounded-[26px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-5 sm:p-6 transition-[border-color] duration-150 ease-out hover:border-[#cfd7e3] dark:hover:border-white/20"
              [attr.inert]="walletVolteada() ? '' : null"
            >
              <button
                type="button"
                (click)="alternarWalletVolteada()"
                aria-label="Ver reverso de tu billetera con detalle de categorías"
                [attr.aria-pressed]="walletVolteada()"
                class="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1e62ec]"
              ></button>

              <div class="pointer-events-none relative z-10 flex h-full flex-col justify-between gap-4">
                <header class="flex flex-wrap items-center justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <span
                      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12.5px] font-semibold text-white"
                      [style.background-color]="res.persona.colorIdentidad"
                      aria-hidden="true"
                    >
                      {{ res.persona.iniciales }}
                    </span>
                    <div>
                      <h1
                        id="titulo-billetera-mensual"
                        class="text-[17px] sm:text-[18.5px] font-semibold tracking-[-0.015em] text-[#161b22] dark:text-[#f3f4f6]"
                      >
                        Billetera de {{ res.persona.nombre }}
                      </h1>
                      <p class="flex items-center gap-1.5 text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                        @if (res.totalSumas === 0 && res.totalRestas === 0) {
                          <span class="h-1.5 w-1.5 rounded-full bg-[#94a3b8]" aria-hidden="true"></span>
                          <span>Sin categorías registradas</span>
                        } @else if (res.saldoDisponible >= 0) {
                          <span class="h-1.5 w-1.5 rounded-full bg-[#157f4b] dark:bg-[#38b876]" aria-hidden="true"></span>
                          <span>Mes equilibrado</span>
                        } @else {
                          <span class="h-1.5 w-1.5 rounded-full bg-[#c4242a] dark:bg-[#e5566f]" aria-hidden="true"></span>
                          <span>Gastos sobre ingresos</span>
                        }
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-2.5">
                    <svg
                      class="hidden h-4 w-4 text-[#94a3b8]/70 dark:text-white/25 sm:block"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.6"
                      aria-hidden="true"
                    >
                      <path stroke-linecap="round" d="M8.5 14.5a3.5 3.5 0 000-5M12 17a7 7 0 000-10M15.5 19.5a10.5 10.5 0 000-15" />
                    </svg>

                    <svg
                      class="hidden h-6 w-8 text-[#cbd5e1]/80 dark:text-white/20 sm:block"
                      viewBox="0 0 36 26"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="5.25" stroke="currentColor" stroke-width="1.4" />
                      <path d="M12 1v24M24 1v24M1 9h11M24 9h11M1 17h11M24 17h11" stroke="currentColor" stroke-width="1.1" />
                    </svg>

                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-[#f5f7fa] dark:bg-[#1e2025] px-3 py-1 text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5] transition-[transform,border-color,color,background-color] duration-150 ease-out group-hover:border-[#cfd7e3] dark:group-hover:border-white/25 group-hover:text-[#161b22] dark:group-hover:text-[#f3f4f6] group-active:scale-95"
                      aria-hidden="true"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Reverso</span>
                    </span>
                  </div>
                </header>

                <div class="py-1 text-center">
                  <p class="text-[13px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                    Dinero disponible al mes
                  </p>
                  <p
                    class="cifras-tabulares mt-1.5 text-[34px] sm:text-[40px] font-semibold tracking-[-0.03em] leading-none"
                    [class]="
                      res.saldoDisponible >= 0
                        ? 'text-[#161b22] dark:text-[#f3f4f6]'
                        : 'text-[#c4242a] dark:text-[#fca5a5]'
                    "
                  >
                    {{ saldoAnimado() | formatoMoneda: saldoAnimado() > 0 }}
                  </p>

                  <p class="mx-auto mt-2 max-w-[50ch] text-[13px] leading-snug text-[#57606a] dark:text-[#a3abb5]">
                    @if (res.totalSumas === 0 && res.totalRestas === 0) {
                      Agrega tus ingresos y gastos en la pestaña Categorías para ver cuánto te queda libre.
                    } @else if (res.saldoDisponible >= 0) {
                      Te queda libre el
                      <span class="cifras-tabulares font-semibold text-[#157f4b] dark:text-[#4ade80]">
                        {{ porcentajeLibreAnimado() }}%
                      </span>
                      de tus ganancias después de cubrir tus compromisos.
                    } @else {
                      Tus gastos superan tus ganancias por
                      <span class="cifras-tabulares font-semibold text-[#c4242a] dark:text-[#fca5a5]">
                        {{ ocultarGanancias() || ocultarGastos() || ocultarAhorro() ? '••••••' : (excesoAnimado() | formatoMoneda) }}
                      </span>
                      . Ajusta o pausa tus categorías para equilibrar tu mes.
                    }
                  </p>

                  @if (res.totalSumas > 0 || res.totalRestas > 0) {
                    <div class="mx-auto mt-4 max-w-2xl space-y-2.5">
                      <div class="cifras-tabulares flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[12.5px]">
                        <span class="text-[#57606a] dark:text-[#a3abb5]">
                          Entra
                          <strong class="ml-1 font-semibold text-[#11663c] dark:text-[#4ade80]">
                            {{ ocultarGanancias() ? '••••' : (res.totalSumas | formatoMoneda: res.totalSumas > 0) }}
                          </strong>
                        </span>
                        <span class="text-[#57606a] dark:text-[#a3abb5]">
                          Gastos
                          <strong class="ml-1 font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                            @if (ocultarGastos()) {
                              ••••
                            } @else if (res.totalGastosReales > 0) {
                              -{{ res.totalGastosReales | formatoMoneda }}
                            } @else {
                              {{ 0 | formatoMoneda }}
                            }
                          </strong>
                        </span>
                        @if (res.totalAhorroFijo > 0) {
                          <span class="text-[#57606a] dark:text-[#a3abb5]">
                            Ahorro fijo
                            <strong class="ml-1 font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                              {{ ocultarAhorro() ? '••••' : (res.totalAhorroFijo | formatoMoneda) }}
                            </strong>
                          </span>
                        }
                      </div>

                      <div>
                        <div
                          class="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.08]"
                          role="img"
                          [attr.aria-label]="
                            'Uso mensual: ' +
                            porcentajeComprometidoSeguro() +
                            ' por ciento comprometido y ' +
                            porcentajeLibreBarra() +
                            ' por ciento libre'
                          "
                        >
                          @if (res.saldoDisponible >= 0 && res.totalSumas > 0) {
                            @if (porcentajeGastosRealesBarraAnimada() > 0) {
                              <div
                                class="h-full rounded-l-full bg-[#94a3b8]/55 dark:bg-white/25"
                                [style.width.%]="porcentajeGastosRealesBarraAnimada()"
                              ></div>
                            }
                            @if (res.totalAhorroFijo > 0) {
                              <div
                                class="h-full bg-[#1e62ec] dark:bg-[#5a96ff]"
                                [style.width.%]="porcentajeAhorroBarraAnimada()"
                              ></div>
                            }
                            @if (porcentajeLibreBarraAnimada() > 0) {
                              <div
                                class="h-full rounded-r-full bg-[#157f4b] dark:bg-[#38b876]"
                                [style.width.%]="porcentajeLibreBarraAnimada()"
                              ></div>
                            }
                          } @else {
                            <div class="animar-barra h-full w-full rounded-full bg-[#c4242a] dark:bg-[#e5566f]"></div>
                          }
                        </div>

                        <div class="cifras-tabulares mt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                          <span class="flex items-center gap-2">
                            @if (res.totalSumas > 0) {
                              <span>{{ porcentajeComprometidoAnimado() }}% comprometido</span>
                              @if (res.totalAhorroFijo > 0) {
                                <span class="inline-flex items-center gap-1">
                                  <span class="h-1.5 w-1.5 rounded-full bg-[#1e62ec] dark:bg-[#5a96ff]" aria-hidden="true"></span>
                                  {{ res.porcentajeAhorro }}% ahorro
                                </span>
                              }
                            } @else {
                              <span>Sin ingresos registrados</span>
                            }
                          </span>
                          <span class="inline-flex items-center gap-1.5 font-medium">
                            @if (res.totalSumas > 0 && res.saldoDisponible >= 0) {
                              <span class="h-1.5 w-1.5 rounded-full bg-[#157f4b] dark:bg-[#38b876]" aria-hidden="true"></span>
                              <span class="text-[#11663c] dark:text-[#4ade80]">{{ porcentajeLibreAnimado() }}% libre</span>
                            } @else if (res.saldoDisponible < 0) {
                              <span class="h-1.5 w-1.5 rounded-full bg-[#c4242a] dark:bg-[#e5566f]" aria-hidden="true"></span>
                              <span class="text-[#9e1c22] dark:text-[#fca5a5]">Excede ingresos</span>
                            } @else {
                              <span>—</span>
                            }
                          </span>
                        </div>
                      </div>
                    </div>
                  }
                </div>

                <footer class="flex items-center justify-between border-t border-[#e6eaf0] dark:border-white/8 pt-2.5 text-[11.5px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                  <span>Cuadra · CLP</span>
                  <span>Toca para girar</span>
                </footer>
              </div>
            </article>

            <article
              class="tarjeta-giratoria-cara tarjeta-giratoria-reverso group relative rounded-[26px] border border-[#e6eaf0] dark:border-white/10 bg-[#fafbfd] dark:bg-[#141619] transition-[border-color] duration-150 ease-out hover:border-[#cfd7e3] dark:hover:border-white/20"
              [attr.inert]="!walletVolteada() ? '' : null"
            >
              <button
                type="button"
                (click)="alternarWalletVolteada()"
                aria-label="Volver al frente de tu billetera"
                [attr.aria-pressed]="walletVolteada()"
                class="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1e62ec]"
              ></button>

              <div class="pointer-events-none relative z-10 flex h-full flex-col justify-between">
                <header class="rounded-t-[25px] border-b border-[#e6eaf0] dark:border-white/8 bg-[#f5f7fa] dark:bg-[#1e2025] px-5 py-3 sm:px-6">
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                      <span
                        class="h-2.5 w-2.5 rounded-full"
                        [style.background-color]="res.persona.colorIdentidad"
                        aria-hidden="true"
                      ></span>
                      <span class="text-[13px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
                        Detalle de tarjeta · {{ res.persona.nombre }}
                      </span>
                    </div>

                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border border-[#d3d9e2] dark:border-white/12 bg-white dark:bg-[#16171a] px-3 py-1 text-[12px] font-medium text-[#161b22] dark:text-[#f3f4f6] transition-[transform,border-color,background-color] duration-150 ease-out group-hover:border-[#94a3b8] dark:group-hover:border-white/25 group-active:scale-95"
                      aria-hidden="true"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Frente</span>
                    </span>
                  </div>
                </header>

                <div class="flex flex-1 flex-col justify-between gap-3 p-5 sm:px-6 sm:py-4">
                  <div class="grid grid-cols-1 divide-y divide-[#e6eaf0] dark:divide-white/8 rounded-[16px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div class="flex flex-col justify-between p-3.5 sm:p-4">
                      <div>
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-1.5">
                            <span class="h-2 w-2 rounded-full bg-[#157f4b] dark:bg-[#4ade80]" aria-hidden="true"></span>
                            <p class="text-[12.5px] font-semibold text-[#11663c] dark:text-[#4ade80]">
                              Ganancias
                            </p>
                          </div>
                          <div class="pointer-events-auto relative z-20">
                            <app-boton-ocultar-montos
                              [oculto]="ocultarGanancias()"
                              etiqueta="Ocultar montos de ganancias"
                              tono="ganancia"
                              (alternar)="servicioPresupuesto.alternarOcultarGanancias()"
                            />
                          </div>
                        </div>
                        <p class="cifras-tabulares mt-1 text-[20px] font-semibold tracking-tight text-[#11663c] dark:text-[#4ade80]">
                          {{ ocultarGanancias() ? '••••••' : (res.totalSumas | formatoMoneda: res.totalSumas > 0) }}
                        </p>
                        <p class="cifras-tabulares mt-0.5 text-[11px] text-[#57606a] dark:text-[#a3abb5]">
                          100% base · {{ res.cantidadSumas }} {{ res.cantidadSumas === 1 ? 'fuente' : 'fuentes' }}
                          @if (res.totalInteresAhorroMensual > 0) {
                            · +{{ ocultarGanancias() || ocultarAhorro() ? '••••' : (res.totalInteresAhorroMensual | formatoMoneda) }} rend.
                          }
                        </p>
                      </div>

                      <div class="mt-2.5 border-t border-[#e6eaf0] dark:border-white/8 pt-2.5">
                        @if (res.distribucionSumas.length === 0) {
                          <p class="text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                            Sin fuentes activas.
                          </p>
                        } @else {
                          <ul class="space-y-1">
                            @for (item of primerosElementos(res.distribucionSumas, 2); track item.id) {
                              <li class="flex items-center justify-between gap-2 text-[11.5px]">
                                <span class="flex min-w-0 items-center gap-1.5">
                                  <span class="h-1.5 w-1.5 shrink-0 rounded-full" [style.background-color]="item.color" aria-hidden="true"></span>
                                  <span class="truncate font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ item.nombre }}</span>
                                </span>
                                <span class="cifras-tabulares shrink-0 font-semibold text-[#11663c] dark:text-[#4ade80]">
                                  {{ ocultarGanancias() ? '••••' : (item.monto | formatoMoneda: true) }}
                                </span>
                              </li>
                            }
                          </ul>
                          @if (res.distribucionSumas.length > 2) {
                            <p class="mt-1 text-[10.5px] text-[#656d76] dark:text-[#8c95a0]">
                              +{{ res.distribucionSumas.length - 2 }} más
                            </p>
                          }
                        }
                      </div>
                    </div>

                    <div class="flex flex-col justify-between p-3.5 sm:p-4">
                      <div>
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-1.5">
                            <span class="h-2 w-2 rounded-full bg-[#64748b] dark:bg-[#94a3b8]" aria-hidden="true"></span>
                            <p class="text-[12.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                              Gastos reales
                            </p>
                          </div>
                          <div class="pointer-events-auto relative z-20">
                            <app-boton-ocultar-montos
                              [oculto]="ocultarGastos()"
                              etiqueta="Ocultar montos de gastos"
                              tono="neutro"
                              (alternar)="servicioPresupuesto.alternarOcultarGastos()"
                            />
                          </div>
                        </div>
                        <p class="cifras-tabulares mt-1 text-[20px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
                          @if (ocultarGastos()) {
                            ••••••
                          } @else if (res.totalGastosReales > 0) {
                            -{{ res.totalGastosReales | formatoMoneda }}
                          } @else {
                            {{ 0 | formatoMoneda }}
                          }
                        </p>
                        <p class="cifras-tabulares mt-0.5 text-[11px] text-[#57606a] dark:text-[#a3abb5]">
                          {{ res.porcentajeGastosReales }}% ingresos · {{ res.desgloseGastosReales.length }}
                          {{ res.desgloseGastosReales.length === 1 ? 'categoría' : 'categorías' }}
                        </p>
                      </div>

                      <div class="mt-2.5 border-t border-[#e6eaf0] dark:border-white/8 pt-2.5">
                        @if (res.desgloseGastosReales.length === 0) {
                          <p class="text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                            Sin gastos activos.
                          </p>
                        } @else {
                          <ul class="space-y-1">
                            @for (item of primerosElementos(res.desgloseGastosReales, 2); track item.id) {
                              <li class="flex items-center justify-between gap-2 text-[11.5px]">
                                <span class="flex min-w-0 items-center gap-1.5">
                                  <span class="h-1.5 w-1.5 shrink-0 rounded-full" [style.background-color]="item.color" aria-hidden="true"></span>
                                  <span class="truncate font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ item.nombre }}</span>
                                </span>
                                <span class="cifras-tabulares shrink-0 font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                                  {{ ocultarGastos() ? '••••' : '-' + (item.monto | formatoMoneda) }}
                                  <span class="ml-0.5 font-normal text-[#57606a] dark:text-[#a3abb5]">{{ item.porcentajeGanancias }}%</span>
                                </span>
                              </li>
                            }
                          </ul>
                          @if (res.desgloseGastosReales.length > 2) {
                            <p class="mt-1 text-[10.5px] text-[#656d76] dark:text-[#8c95a0]">
                              +{{ res.desgloseGastosReales.length - 2 }} más
                            </p>
                          }
                        }
                      </div>
                    </div>

                    <div class="flex flex-col justify-between p-3.5 sm:p-4">
                      <div>
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-1.5">
                            <span class="h-2 w-2 rounded-full bg-[#1e62ec] dark:bg-[#7fb1ff]" aria-hidden="true"></span>
                            <p class="text-[12.5px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                              Ahorro fijo
                            </p>
                          </div>
                          <div class="pointer-events-auto relative z-20">
                            <app-boton-ocultar-montos
                              [oculto]="ocultarAhorro()"
                              etiqueta="Ocultar montos de ahorro"
                              tono="ahorro"
                              (alternar)="servicioPresupuesto.alternarOcultarAhorro()"
                            />
                          </div>
                        </div>
                        <p class="cifras-tabulares mt-1 text-[20px] font-semibold tracking-tight text-[#1e62ec] dark:text-[#7fb1ff]">
                          {{ ocultarAhorro() ? '••••••' : (res.totalAhorroFijo | formatoMoneda) }}
                        </p>
                        <p class="cifras-tabulares mt-0.5 text-[11px] text-[#57606a] dark:text-[#a3abb5]">
                          @if (res.totalAhorroFijo > 0) {
                            {{ res.porcentajeAhorro }}% tasa · {{ res.desgloseAhorroFijo.length }}
                            {{ res.desgloseAhorroFijo.length === 1 ? 'categoría' : 'categorías' }}
                          } @else {
                            Sin ahorro fijo reservado
                          }
                        </p>
                      </div>

                      <div class="mt-2.5 border-t border-[#e6eaf0] dark:border-white/8 pt-2.5">
                        @if (res.desgloseAhorroFijo.length === 0) {
                          <p class="text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                            Sin ahorro fijo activo.
                          </p>
                        } @else {
                          <ul class="space-y-1">
                            @for (item of primerosElementos(res.desgloseAhorroFijo, 2); track item.id) {
                              <li class="flex items-center justify-between gap-2 text-[11.5px]">
                                <span class="flex min-w-0 items-center gap-1.5">
                                  <span class="h-1.5 w-1.5 shrink-0 rounded-full" [style.background-color]="item.color" aria-hidden="true"></span>
                                  <span class="truncate font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ item.nombre }}</span>
                                </span>
                                <span class="cifras-tabulares shrink-0 font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                                  {{ ocultarAhorro() ? '••••' : (item.monto | formatoMoneda) }}
                                  <span class="ml-0.5 font-normal text-[#57606a] dark:text-[#a3abb5]">{{ item.porcentajeGanancias }}%</span>
                                </span>
                              </li>
                            }
                          </ul>
                          @if (res.desgloseAhorroFijo.length > 2) {
                            <p class="mt-1 text-[10.5px] text-[#656d76] dark:text-[#8c95a0]">
                              +{{ res.desgloseAhorroFijo.length - 2 }} más
                            </p>
                          }
                        }
                      </div>
                    </div>
                  </div>

                  <footer class="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                    <span class="cifras-tabulares">
                      Saldo libre:
                      <strong class="font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                        {{
                          ocultarGanancias() || ocultarGastos() || ocultarAhorro()
                            ? '••••••'
                            : (res.saldoDisponible | formatoMoneda: res.saldoDisponible > 0)
                        }}
                      </strong>
                      ({{ res.porcentajeLibre }}% de tus ingresos)
                    </span>
                    <span class="text-[11px] font-medium text-[#656d76] dark:text-[#8c95a0]">Toca para volver</span>
                  </footer>
                </div>
              </div>
            </article>
          </div>
        </section>
            </div>

            <div
              class="carrusel-wallets-diapositiva"
              role="group"
              aria-roledescription="tarjeta"
              aria-label="2 de 2: Mi ahorro acumulado"
              [attr.data-posicion]="posicionWallet('ahorro')"
            >
              @if (walletActiva() !== 'ahorro') {
                <button
                  type="button"
                  (click)="seleccionarWallet('ahorro')"
                  aria-label="Mostrar Mi ahorro acumulado"
                  class="absolute inset-0 z-30 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                ></button>
              }
        <section
          aria-labelledby="titulo-ahorro-dashboard"
          class="tarjeta-giratoria-escena h-full"
          [attr.inert]="walletActiva() !== 'ahorro' ? '' : null"
        >
          <div
            class="tarjeta-giratoria-cuerpo h-full"
            [class.esta-volteada]="ahorroAcumuladoVolteado()"
          >
            <article
              class="tarjeta-giratoria-cara tarjeta-giratoria-frente group relative rounded-[26px] border border-[#e6eaf0] bg-white dark:border-white/10 dark:bg-[#16171a] p-5 sm:p-6 transition-[border-color] duration-150 ease-out hover:border-[#cfd7e3] dark:hover:border-white/20"
              [attr.inert]="ahorroAcumuladoVolteado() ? '' : null"
            >
              <button
                type="button"
                (click)="alternarAhorroAcumuladoVolteado()"
                aria-label="Ver reverso de ahorro acumulado con cuentas y ahorros considerados"
                [attr.aria-pressed]="ahorroAcumuladoVolteado()"
                class="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1e62ec]"
              ></button>

              <div class="pointer-events-none relative z-10 flex h-full flex-col justify-between gap-4">
                <header class="flex flex-wrap items-center justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <span
                      class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0fe] text-[12.5px] font-semibold text-[#0c3b9c] dark:bg-[#1e2536] dark:text-[#7fb1ff]"
                      aria-hidden="true"
                    >
                      {{ res.persona.iniciales }}
                    </span>
                    <div>
                      <h2
                        id="titulo-ahorro-dashboard"
                        class="text-[17px] sm:text-[18.5px] font-semibold tracking-[-0.015em] text-[#161b22] dark:text-[#f3f4f6]"
                      >
                        Mi ahorro acumulado
                      </h2>
                      <p class="flex items-center gap-1.5 text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                        <span class="h-1.5 w-1.5 rounded-full bg-[#1e62ec] dark:bg-[#5a96ff]" aria-hidden="true"></span>
                        <span>{{ cuentasAhorro().length }} {{ cuentasAhorro().length === 1 ? 'cuenta guardada' : 'cuentas guardadas' }} · Solo lectura</span>
                      </p>
                    </div>
                  </div>

                  <div class="flex items-center gap-2.5">
                    <svg
                      class="hidden h-4 w-4 text-[#94a3b8]/70 dark:text-white/25 sm:block"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.6"
                      aria-hidden="true"
                    >
                      <path stroke-linecap="round" d="M8.5 14.5a3.5 3.5 0 000-5M12 17a7 7 0 000-10M15.5 19.5a10.5 10.5 0 000-15" />
                    </svg>

                    <svg
                      class="hidden h-6 w-8 text-[#cbd5e1]/80 dark:text-white/20 sm:block"
                      viewBox="0 0 36 26"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="5.25" stroke="currentColor" stroke-width="1.4" />
                      <path d="M12 1v24M24 1v24M1 9h11M24 9h11M1 17h11M24 17h11" stroke="currentColor" stroke-width="1.1" />
                    </svg>

                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-[#f5f7fa] dark:bg-[#1e2025] px-3 py-1 text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5] transition-[transform,border-color,color,background-color] duration-150 ease-out group-hover:border-[#cfd7e3] dark:group-hover:border-white/25 group-hover:text-[#161b22] dark:group-hover:text-[#f3f4f6] group-active:scale-95"
                      aria-hidden="true"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Reverso</span>
                    </span>
                  </div>
                </header>

                <div class="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
                  <div class="sm:col-span-6">
                    <p class="text-[13px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                      Saldo total guardado
                    </p>
                    <p class="cifras-tabulares mt-1.5 text-[32px] sm:text-[38px] font-semibold tracking-[-0.03em] text-[#161b22] dark:text-[#f3f4f6] leading-none">
                      {{ ocultarAhorro() ? '••••••' : (totalAhorroCuentas() | formatoMoneda) }}
                    </p>
                    @if (totalInteresCuentas() > 0) {
                      <p class="cifras-tabulares mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#e6f7ee] dark:bg-[#38b876]/14 px-2.5 py-0.5 text-[12px] font-medium text-[#11663c] dark:text-[#4ade80]">
                        <span class="h-1.5 w-1.5 rounded-full bg-[#157f4b] dark:bg-[#38b876]" aria-hidden="true"></span>
                        Genera {{ ocultarGanancias() || ocultarAhorro() ? '••••' : '+' + (totalInteresCuentas() | formatoMoneda) }}/mes en rendimiento
                      </p>
                    } @else {
                      <p class="mt-2 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                        Suma de tus cuentas de ahorro registradas.
                      </p>
                    }
                  </div>

                  @if (ahorroAcumulado(); as proyAcum) {
                    <div class="rounded-[16px] bg-[#f5f7fa] dark:bg-[#1e2025] p-4 sm:col-span-6">
                      <div class="flex items-center gap-1.5">
                        <span class="h-2 w-2 rounded-full bg-[#1e62ec] dark:bg-[#5a96ff]" aria-hidden="true"></span>
                        <p class="text-[12px] font-medium text-[#1e62ec] dark:text-[#7fb1ff]">
                          Proyección a 12 meses
                        </p>
                      </div>
                      <p class="cifras-tabulares mt-1 text-[24px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[#161b22] dark:text-[#f3f4f6] leading-tight">
                        {{ ocultarAhorro() ? '••••••' : (proyAcum.totalEn12Meses | formatoMoneda) }}
                      </p>
                      <p class="cifras-tabulares mt-1 text-[11.5px] text-[#57606a] dark:text-[#a3abb5]">
                        @if (proyAcum.montoMensualSeleccionado > 0) {
                          Sumando +{{ ocultarAhorro() ? '••••' : (proyAcum.montoMensualSeleccionado | formatoMoneda) }}/mes ({{ proyAcum.categoriasIncluidas.length }} {{ proyAcum.categoriasIncluidas.length === 1 ? 'ahorro' : 'ahorros' }})
                        } @else {
                          Sin ahorros fijos seleccionados a 12m
                        }
                      </p>
                    </div>
                  }
                </div>

                <footer class="flex items-center justify-between border-t border-[#e6eaf0] dark:border-white/8 pt-2.5 text-[11.5px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                  <span>Cuadra · Patrimonio</span>
                  <span>Toca para girar</span>
                </footer>
              </div>
            </article>

            <article
              class="tarjeta-giratoria-cara tarjeta-giratoria-reverso group relative rounded-[26px] border border-[#e6eaf0] bg-[#fafbfd] dark:border-white/10 dark:bg-[#141619] transition-[border-color] duration-150 ease-out hover:border-[#cfd7e3] dark:hover:border-white/20"
              [attr.inert]="!ahorroAcumuladoVolteado() ? '' : null"
            >
              <button
                type="button"
                (click)="alternarAhorroAcumuladoVolteado()"
                aria-label="Volver al frente de ahorro acumulado"
                [attr.aria-pressed]="ahorroAcumuladoVolteado()"
                class="absolute inset-0 z-0 cursor-pointer rounded-[26px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1e62ec]"
              ></button>

              <div class="pointer-events-none relative z-10 flex h-full flex-col justify-between">
                <header class="rounded-t-[25px] border-b border-[#e6eaf0] dark:border-white/8 bg-[#f5f7fa] dark:bg-[#1e2025] px-5 py-3 sm:px-6">
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                      <span class="h-2.5 w-2.5 rounded-full bg-[#1e62ec] dark:bg-[#5a96ff]" aria-hidden="true"></span>
                      <span class="text-[13px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
                        Detalle de ahorro acumulado · Solo lectura
                      </span>
                    </div>
                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border border-[#d3d9e2] dark:border-white/12 bg-white dark:bg-[#16171a] px-3 py-1 text-[12px] font-medium text-[#161b22] dark:text-[#f3f4f6] transition-[transform,border-color,background-color] duration-150 ease-out group-hover:border-[#94a3b8] dark:group-hover:border-white/25 group-active:scale-95"
                      aria-hidden="true"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Frente</span>
                    </span>
                  </div>
                </header>

                <div class="grid flex-1 grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:px-6 sm:py-4">
                  <div>
                    <p class="text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                      Cuentas guardadas ({{ ocultarAhorro() ? '••••••' : (totalAhorroCuentas() | formatoMoneda) }})
                    </p>
                    @if (cuentasAhorro().length === 0) {
                      <p class="mt-2 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                        Sin cuentas registradas todavía.
                      </p>
                    } @else {
                      <ul class="mt-2 divide-y divide-[#e6eaf0] dark:divide-white/8 rounded-[14px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a]">
                        @for (cuenta of primerosElementos(cuentasAhorro(), 3); track cuenta.id) {
                          @let interesCuenta = servicioPresupuesto.calcularRendimientoMensualCuenta(cuenta);
                          <li class="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                            <div class="min-w-0">
                              <span class="block truncate font-medium text-[#161b22] dark:text-[#f3f4f6]">
                                {{ cuenta.nombre }}
                              </span>
                              @if (interesCuenta > 0) {
                                <span class="cifras-tabulares text-[11px] text-[#11663c] dark:text-[#4ade80]">
                                  {{ cuenta.tasaAnual }}% anual · +{{ ocultarGanancias() || ocultarAhorro() ? '••••' : (interesCuenta | formatoMoneda) }}/mes
                                </span>
                              }
                            </div>
                            <span class="cifras-tabulares shrink-0 font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
                              {{ ocultarAhorro() ? '••••••' : (cuenta.monto | formatoMoneda) }}
                            </span>
                          </li>
                        }
                      </ul>
                      @if (cuentasAhorro().length > 3) {
                        <p class="mt-1 text-[11px] text-[#656d76] dark:text-[#8c95a0]">
                          +{{ cuentasAhorro().length - 3 }} más
                        </p>
                      }
                    }
                  </div>

                  @if (ahorroAcumulado(); as proyAcum) {
                    <div>
                      <p class="cifras-tabulares text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                        Ahorros fijos considerados a 12m (+{{ ocultarAhorro() ? '••••' : (proyAcum.montoMensualSeleccionado | formatoMoneda) }}/mes)
                      </p>
                      @if (proyAcum.categoriasIncluidas.length === 0) {
                        <p class="mt-2 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                          No hay ahorros fijos seleccionados para esta proyección.
                        </p>
                      } @else {
                        <div class="mt-2 flex flex-wrap gap-1.5">
                          @for (catInc of proyAcum.categoriasIncluidas; track catInc.id) {
                            <span class="inline-flex items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] px-2.5 py-1 text-[12px]">
                              <span class="h-2 w-2 rounded-full" [style.background-color]="catInc.color" aria-hidden="true"></span>
                              <span class="font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ catInc.nombre }}</span>
                              <span class="cifras-tabulares text-[#57606a] dark:text-[#a3abb5]">
                                {{ ocultarAhorro() ? '••••' : (catInc.monto | formatoMoneda) }}
                              </span>
                            </span>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>

                <footer class="flex items-center justify-between px-5 pb-3.5 sm:px-6 text-[11px] font-medium text-[#656d76] dark:text-[#8c95a0]">
                  <span>Editable desde Categorías</span>
                  <span>Toca para volver</span>
                </footer>
              </div>
            </article>
          </div>
        </section>
            </div>
          </div>

            <button
              type="button"
              (click)="cambiarWallet(1)"
              aria-label="Tarjeta siguiente"
              class="relative z-10 flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white hover:border-[#cfd7e3] dark:hover:border-white/20 active:scale-95 transition-[transform,color,border-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>

          <div class="mt-2.5 flex items-center justify-center gap-1.5">
            @for (wallet of walletsCarrusel; track wallet.id) {
              <button
                type="button"
                (click)="seleccionarWallet(wallet.id)"
                [attr.aria-label]="'Mostrar ' + wallet.nombre"
                [attr.aria-current]="walletActiva() === wallet.id ? 'true' : null"
                class="group flex h-7 items-center justify-center px-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec] rounded-full"
              >
                <span
                  class="block h-2 rounded-full transition-[width,background-color] duration-300 ease-out"
                  [class]="
                    walletActiva() === wallet.id
                      ? 'w-6 bg-[#161b22] dark:bg-[#f3f4f6]'
                      : 'w-2 bg-[#cbd5e1] dark:bg-white/25 group-hover:bg-[#94a3b8]'
                  "
                ></span>
              </button>
            }

            <p class="sr-only" aria-live="polite">
              Tarjeta {{ indiceWalletActiva() + 1 }} de {{ walletsCarrusel.length }}: {{ walletsCarrusel[indiceWalletActiva()].nombre }}
            </p>
          </div>
        </section>

        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            class="rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6 lg:col-span-5"
            aria-labelledby="titulo-distribucion-mes"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <h2
                  id="titulo-distribucion-mes"
                  class="text-[17px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                >
                  En qué se reparte
                </h2>

                <button
                  type="button"
                  (click)="solicitarIrACategorias.emit()"
                  title="Ir a Categorías para agregar"
                  aria-label="Ir a Categorías para agregar una categoría"
                  class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#e6eaf0] dark:border-white/12 bg-[#f5f7fa] dark:bg-[#1e2025] text-[#57606a] dark:text-[#a3abb5] hover:border-[#cfd7e3] dark:hover:border-white/20 hover:text-[#1e62ec] dark:hover:text-[#7fb1ff] active:scale-95 transition-[transform,color,border-color,background-color] duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </div>

              <div
                class="inline-flex rounded-full bg-[#f5f7fa] dark:bg-[#1e2025] p-1"
                role="group"
                aria-label="Tipo de distribución"
              >
                <button
                  type="button"
                  (click)="vistaDistribucion.set('resta')"
                  [attr.aria-pressed]="vistaDistribucion() === 'resta'"
                  class="min-h-[30px] rounded-full px-3 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    vistaDistribucion() === 'resta'
                      ? 'bg-white dark:bg-[#2a2d34] text-[#161b22] dark:text-[#f3f4f6]'
                      : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white'
                  "
                >
                  Gastos
                </button>
                <button
                  type="button"
                  (click)="vistaDistribucion.set('suma')"
                  [attr.aria-pressed]="vistaDistribucion() === 'suma'"
                  class="min-h-[30px] rounded-full px-3 text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    vistaDistribucion() === 'suma'
                      ? 'bg-white dark:bg-[#2a2d34] text-[#157f4b] dark:text-[#4ade80]'
                      : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#157f4b] dark:hover:text-[#4ade80]'
                  "
                >
                  Ganancias
                </button>
              </div>
            </div>

            <div class="mt-3">
              @if (vistaDistribucion() === 'resta') {
                <app-grafico-anillo-distribucion
                  titulo="Distribución de gastos"
                  subtitulo="Salidas y ahorro fijo activos"
                  tipo="resta"
                  [total]="res.totalRestas"
                  [elementos]="res.distribucionRestas"
                  [ocultarMontos]="ocultarGastos()"
                  [ocultarAhorro]="ocultarAhorro()"
                  textoVacio="No hay gastos activos para este perfil."
                />
              } @else {
                <app-grafico-anillo-distribucion
                  titulo="Distribución de ganancias"
                  subtitulo="Ingresos mensuales activos"
                  tipo="suma"
                  [total]="res.totalSumas"
                  [elementos]="res.distribucionSumas"
                  [ocultarMontos]="ocultarGanancias()"
                  textoVacio="No hay ganancias activas para este perfil."
                />
              }
            </div>
          </section>

          <section
            aria-labelledby="titulo-proyecciones-ahorro"
            class="space-y-4 lg:col-span-7"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="titulo-proyecciones-ahorro"
                  class="text-[17px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
                >
                  Proyecciones de ahorro
                </h2>
                <p class="mt-0.5 text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                  Ajusta los meses o crea cuadros separados según cada ahorro que quieras proyectar.
                </p>
              </div>

              <button
                type="button"
                (click)="abrirNuevaProyeccion()"
                class="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#16171a] px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:border-[#1e62ec]/30 dark:hover:border-[#5a96ff]/40 hover:bg-[#eef4ff] dark:hover:bg-[#5a96ff]/12 hover:text-[#1e62ec] dark:hover:text-[#7fb1ff] active:scale-97 transition-[transform,background-color,border-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14m-7-7h14" />
                </svg>
                <span>Nueva proyección</span>
              </button>
            </div>

            @if (proyecciones().length === 0) {
              <div
                class="flex flex-col items-start justify-between gap-4 rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6 sm:flex-row sm:items-center"
              >
                <div>
                  <p class="text-[15px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                    @if (res.desgloseAhorroFijo.length > 0) {
                      Aún no tienes cuadros de proyección creados
                    } @else {
                      Aún no tienes un ahorro fijo configurado
                    }
                  </p>
                  <p class="mt-1 text-[13px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
                    @if (res.desgloseAhorroFijo.length > 0) {
                      Crea uno o más cuadros para proyectar tus ahorros con el horizonte en meses que prefieras.
                    } @else {
                      Clasifica una categoría como <strong class="font-medium text-[#161b22] dark:text-[#f3f4f6]">Ahorro fijo</strong> para empezar a proyectar cuánto juntarás en el tiempo.
                    }
                  </p>
                </div>

                <button
                  type="button"
                  (click)="res.desgloseAhorroFijo.length > 0 ? abrirNuevaProyeccion() : abrirNuevoAhorroFijo()"
                  class="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[#1e62ec] px-4 text-[13px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  {{ res.desgloseAhorroFijo.length > 0 ? 'Crear cuadro' : 'Agregar ahorro fijo' }}
                </button>
              </div>
            } @else {
              <div class="space-y-4">
                @for (proy of proyecciones(); track proy.id) {
                  <article
                    class="flex flex-col justify-between rounded-[24px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-6"
                  >
                    <div>
                      <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                          <h3 class="truncate text-[16.5px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]">
                            {{ proy.nombre }}
                          </h3>
                          <p class="cifras-tabulares mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                            @if (proy.montoMensual > 0) {
                              Apartando {{ ocultarAhorro() ? '••••••' : (proy.montoMensual | formatoMoneda) }} al mes
                            } @else {
                              Sin categorías activas seleccionadas
                            }
                          </p>
                        </div>

                        <div class="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            (click)="editarProyeccion(proy)"
                            [attr.aria-label]="'Configurar ' + proy.nombre"
                            title="Editar nombre, meses o categorías incluidas"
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
                            (click)="eliminarProyeccion(proy)"
                            [disabled]="procesandoProyeccionId() === proy.id"
                            [attr.aria-label]="'Eliminar ' + proy.nombre"
                            title="Eliminar cuadro de proyección"
                            class="flex h-8 w-8 items-center justify-center rounded-full text-[#57606a] dark:text-[#a3abb5] hover:bg-[#ffedea] dark:hover:bg-[#e5566f]/20 hover:text-[#c4242a] dark:hover:text-[#fca5a5] active:scale-95 disabled:opacity-40 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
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
                      </div>

                      <div class="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                        <div class="inline-flex items-center gap-1.5">
                          <label
                            [for]="'meses-proy-' + proy.id"
                            class="text-[12.5px] font-medium text-[#57606a] dark:text-[#a3abb5]"
                          >
                            Horizonte:
                          </label>
                          <input
                            [id]="'meses-proy-' + proy.id"
                            type="number"
                            min="1"
                            max="600"
                            step="1"
                            inputmode="numeric"
                            [ngModel]="proy.meses"
                            (ngModelChange)="alEditarMesesProyeccion(proy, $event)"
                            (change)="confirmarMesesProyeccion(proy, $event)"
                            (blur)="restaurarMesesSiInvalido($event, proy)"
                            [attr.aria-label]="'Meses a proyectar para ' + proy.nombre"
                            class="cifras-tabulares min-h-[34px] w-16 rounded-[10px] border border-[#d3d9e2] dark:border-white/15 bg-[#f8fafc] dark:bg-[#1e2025] px-2.5 text-center text-[13.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                          />
                          <span class="text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
                            {{ proy.meses === 1 ? 'mes' : 'meses' }}
                          </span>
                        </div>

                        <div
                          class="inline-flex rounded-full bg-[#f5f7fa] dark:bg-[#1e2025] p-1"
                          role="group"
                          aria-label="Meses sugeridos"
                        >
                          @for (meses of horizontesDisponibles; track meses) {
                            <button
                              type="button"
                              (click)="fijarMesesProyeccion(proy, meses)"
                              [attr.aria-pressed]="proy.meses === meses"
                              class="cifras-tabulares min-h-[28px] rounded-full px-2.5 text-[12px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                              [class]="
                                proy.meses === meses
                                  ? 'bg-white dark:bg-[#2a2d34] text-[#1e62ec] dark:text-[#7fb1ff]'
                                  : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white'
                              "
                            >
                              {{ meses }}m
                            </button>
                          }
                        </div>
                      </div>

                      <div class="mt-4">
                        <p class="text-[13px] text-[#57606a] dark:text-[#a3abb5]">
                          De aquí a
                          <span class="cifras-tabulares font-medium text-[#161b22] dark:text-[#f3f4f6]">
                            {{ proy.meses }} {{ proy.meses === 1 ? 'mes' : 'meses' }}
                          </span>
                          tendrías
                        </p>
                        <p class="cifras-tabulares mt-1 text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#1e62ec] dark:text-[#7fb1ff] leading-tight">
                          {{ ocultarAhorro() ? '••••••' : (proy.montoProyectado | formatoMoneda) }}
                        </p>
                      </div>
                    </div>

                    <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef2f7] dark:border-white/8 pt-3.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        @for (catInc of proy.categoriasIncluidas; track catInc.id) {
                          <span
                            class="inline-flex items-center gap-1.5 rounded-full bg-[#f5f7fa] dark:bg-[#1e2025] px-2.5 py-1 text-[12px]"
                          >
                            <span
                              class="h-2 w-2 rounded-full"
                              [style.background-color]="catInc.color"
                              aria-hidden="true"
                            ></span>
                            <span class="font-medium text-[#161b22] dark:text-[#f3f4f6]">{{ catInc.nombre }}</span>
                            <span class="cifras-tabulares text-[#57606a] dark:text-[#a3abb5]">
                              {{ ocultarAhorro() ? '••••' : (catInc.monto | formatoMoneda) }}
                            </span>
                          </span>
                        }
                      </div>

                      <button
                        type="button"
                        (click)="editarProyeccion(proy)"
                        class="text-[12.5px] font-medium text-[#1e62ec] dark:text-[#7fb1ff] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                      >
                        Editar categorías
                      </button>
                    </div>
                  </article>
                }
              </div>
            }
          </section>
        </div>
      </div>

      <app-modal-categoria
        [abierto]="modalCategoriaAbierto()"
        [personaId]="res.persona.id"
        [categoriaEditar]="categoriaEnEdicion()"
        [clasificacionInicial]="clasificacionInicialModal()"
        (cerrado)="cerrarModalCategoria()"
      />

      <app-modal-proyeccion
        [abierto]="modalProyeccionAbierto()"
        [personaId]="res.persona.id"
        [proyeccionEditar]="proyeccionEnEdicion()"
        (cerrado)="cerrarModalProyeccion()"
      />
    } @else {
      <section
        class="animar-entrada mx-auto my-8 max-w-md rounded-[26px] border border-[#e6eaf0] dark:border-white/8 bg-white dark:bg-[#16171a] p-7 sm:p-9"
        aria-labelledby="titulo-bienvenida-inicial"
      >
        <h1
          id="titulo-bienvenida-inicial"
          class="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
        >
          Crea tu primera billetera mensual
        </h1>
        <p class="mt-2 text-[14px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
          Define un perfil para organizar tus ingresos, gastos fijos y ahorro en calma, guardado solo en tu navegador.
        </p>

        <form (ngSubmit)="crearPrimerPerfil()" novalidate class="mt-6 space-y-4">
          <div>
            <label
              for="primer-perfil-nombre"
              class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
            >
              Nombre de la persona o perfil <span class="text-[#c4242a]" aria-hidden="true">*</span>
            </label>
            <input
              id="primer-perfil-nombre"
              name="nombreInicial"
              type="text"
              required
              maxlength="40"
              [ngModel]="nombrePrimerPerfil()"
              (ngModelChange)="nombrePrimerPerfil.set($event)"
              (blur)="tocadoPrimerPerfil.set(true)"
              placeholder="Ej. Mi presupuesto, Personal, Hogar"
              [attr.aria-invalid]="mostrarErrorPrimerPerfil() ? 'true' : null"
              class="mt-2 min-h-[46px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            />
            @if (mostrarErrorPrimerPerfil()) {
              <p class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
                Ingresa un nombre para comenzar.
              </p>
            }
          </div>

          <div>
            <label
              for="primer-perfil-edad"
              class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
            >
              Edad (años) <span class="text-[#c4242a]" aria-hidden="true">*</span>
            </label>
            <input
              id="primer-perfil-edad"
              name="edadInicial"
              type="number"
              required
              min="1"
              max="120"
              step="1"
              inputmode="numeric"
              [ngModel]="edadPrimerPerfilTexto()"
              (ngModelChange)="edadPrimerPerfilTexto.set($event)"
              (blur)="tocadoEdadPrimerPerfil.set(true)"
              placeholder="Ej. 28"
              [attr.aria-invalid]="mostrarErrorEdadPrimerPerfil() ? 'true' : null"
              class="cifras-tabulares mt-2 min-h-[46px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            />
            @if (mostrarErrorEdadPrimerPerfil()) {
              <p class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
                Ingresa una edad válida entre 1 y 120 años.
              </p>
            }
          </div>

          <button
            type="submit"
            [disabled]="creandoPrimerPerfil()"
            class="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#1e62ec] px-5 text-[14px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            @if (creandoPrimerPerfil()) {
              <span class="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
              <span>Creando perfil...</span>
            } @else {
              <span>Comenzar presupuesto</span>
            }
          </button>
        </form>
      </section>
    }
  `,
})
export class DashboardPresupuestoComponent {
  readonly solicitarIrACategorias = output<void>();
  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resumen = this.servicioPresupuesto.resumenPersonaActiva;
  readonly proyecciones = this.servicioPresupuesto.proyeccionesPersonaActiva;
  readonly cuentasAhorro = this.servicioPresupuesto.cuentasAhorroPersonaActiva;
  readonly totalAhorroCuentas = this.servicioPresupuesto.totalAhorroCuentasPersonaActiva;
  readonly totalInteresCuentas = this.servicioPresupuesto.totalInteresCuentasPersonaActiva;
  readonly ahorroAcumulado = this.servicioPresupuesto.ahorroAcumuladoProyectadoPersonaActiva;
  readonly ocultarGanancias = this.servicioPresupuesto.ocultarGanancias;
  readonly ocultarGastos = this.servicioPresupuesto.ocultarGastos;
  readonly ocultarAhorro = this.servicioPresupuesto.ocultarAhorro;
  readonly ahorroAcumuladoVolteado = signal<boolean>(false);

  readonly vistaDistribucion = signal<VistaDistribucion>('resta');
  readonly modalCategoriaAbierto = signal<boolean>(false);
  readonly categoriaEnEdicion = signal<CategoriaPresupuesto | null>(null);
  readonly clasificacionInicialModal = signal<ClasificacionCategoria | null>(null);
  readonly modalProyeccionAbierto = signal<boolean>(false);
  readonly proyeccionEnEdicion = signal<ProyeccionCalculada | null>(null);
  readonly procesandoProyeccionId = signal<string | null>(null);
  readonly horizontesDisponibles = [6, 12, 24] as const;

  readonly walletVolteada = signal<boolean>(false);
  readonly walletsCarrusel: ReadonlyArray<{ id: WalletCarrusel; nombre: string }> = [
    { id: 'principal', nombre: 'Billetera mensual' },
    { id: 'ahorro', nombre: 'Mi ahorro acumulado' },
  ];
  readonly walletActiva = signal<WalletCarrusel>('principal');
  readonly carruselAnimado = signal<boolean>(false);
  readonly indiceWalletActiva = computed(() =>
    this.walletsCarrusel.findIndex((wallet) => wallet.id === this.walletActiva()),
  );
  private inicioDeslizamientoX: number | null = null;

  readonly saldoAnimado = signal<number>(0);
  readonly porcentajeLibreAnimado = signal<number>(0);
  readonly porcentajeComprometidoAnimado = signal<number>(0);
  private animacionWalletId: number | null = null;

  readonly nombrePrimerPerfil = signal<string>('');
  readonly edadPrimerPerfilTexto = signal<string | number>('');
  readonly tocadoPrimerPerfil = signal<boolean>(false);
  readonly tocadoEdadPrimerPerfil = signal<boolean>(false);
  readonly intentoPrimerPerfil = signal<boolean>(false);
  readonly creandoPrimerPerfil = signal<boolean>(false);

  readonly edadPrimerPerfil = computed<number | null>(() => {
    const bruto = this.edadPrimerPerfilTexto().toString().trim();
    if (!bruto) return null;
    const numero = Number(bruto);
    if (!Number.isFinite(numero)) return null;
    const redondeada = Math.round(numero);
    return redondeada >= 1 && redondeada <= 120 ? redondeada : null;
  });

  readonly mostrarErrorPrimerPerfil = computed(
    () =>
      (this.tocadoPrimerPerfil() || this.intentoPrimerPerfil()) &&
      !this.nombrePrimerPerfil().trim(),
  );

  readonly mostrarErrorEdadPrimerPerfil = computed(
    () =>
      (this.tocadoEdadPrimerPerfil() || this.intentoPrimerPerfil()) &&
      this.edadPrimerPerfil() === null,
  );

  readonly porcentajeComprometidoSeguro = computed(() => {
    const res = this.resumen();
    if (!res || res.totalSumas <= 0) return res && res.totalRestas > 0 ? 100 : 0;
    return Math.round((res.totalRestas / res.totalSumas) * 1000) / 10;
  });

  readonly porcentajeComprometidoBarra = computed(() =>
    Math.min(100, Math.max(0, this.porcentajeComprometidoSeguro())),
  );

  readonly porcentajeLibreBarra = computed(() =>
    Math.max(0, Math.round((100 - this.porcentajeComprometidoBarra()) * 10) / 10),
  );

  readonly excesoAnimado = computed(() =>
    Math.abs(Math.min(0, this.saldoAnimado())),
  );

  readonly porcentajeLibreBarraAnimada = computed(() =>
    Math.min(100, Math.max(0, this.porcentajeLibreAnimado())),
  );

  readonly porcentajeComprometidoBarraAnimada = computed(() =>
    Math.min(
      100 - this.porcentajeLibreBarraAnimada(),
      Math.max(0, this.porcentajeComprometidoAnimado()),
    ),
  );

  readonly porcentajeAhorroBarraAnimada = computed(() => {
    const res = this.resumen();
    if (!res || res.totalRestas <= 0 || res.totalAhorroFijo <= 0) return 0;
    const proporcion = Math.min(1, res.totalAhorroFijo / res.totalRestas);
    return Math.round(this.porcentajeComprometidoBarraAnimada() * proporcion * 100) / 100;
  });

  readonly porcentajeGastosRealesBarraAnimada = computed(() =>
    Math.max(
      0,
      Math.round((this.porcentajeComprometidoBarraAnimada() - this.porcentajeAhorroBarraAnimada()) * 100) /
        100,
    ),
  );

  constructor() {
    effect(() => {
      const res = this.resumen();
      if (!res) {
        this.cancelarAnimacionWallet();
        this.saldoAnimado.set(0);
        this.porcentajeLibreAnimado.set(0);
        this.porcentajeComprometidoAnimado.set(0);
        return;
      }

      const objetivoSaldo = res.saldoDisponible;
      const objetivoPctLibre =
        res.totalSumas > 0 && res.saldoDisponible >= 0 ? res.porcentajeLibre : 0;
      const objetivoPctComprometido =
        res.totalSumas > 0
          ? this.porcentajeComprometidoSeguro()
          : res.totalRestas > 0
            ? 100
            : 0;

      this.animarCifrasWallet(objetivoSaldo, objetivoPctLibre, objetivoPctComprometido);
    });

    this.destroyRef.onDestroy(() => this.cancelarAnimacionWallet());
  }

  private cancelarAnimacionWallet(): void {
    if (this.animacionWalletId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.animacionWalletId);
      this.animacionWalletId = null;
    }
  }

  private animarCifrasWallet(
    objetivoSaldo: number,
    objetivoPctLibre: number,
    objetivoPctComprometido: number,
  ): void {
    const prefiereMovimientoReducido =
      typeof window === 'undefined' ||
      typeof requestAnimationFrame !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefiereMovimientoReducido) {
      this.cancelarAnimacionWallet();
      this.saldoAnimado.set(objetivoSaldo);
      this.porcentajeLibreAnimado.set(objetivoPctLibre);
      this.porcentajeComprometidoAnimado.set(objetivoPctComprometido);
      return;
    }

    const inicioSaldo = untracked(() => this.saldoAnimado());
    const inicioPctLibre = untracked(() => this.porcentajeLibreAnimado());
    const inicioPctComprometido = untracked(() => this.porcentajeComprometidoAnimado());

    if (
      inicioSaldo === objetivoSaldo &&
      inicioPctLibre === objetivoPctLibre &&
      inicioPctComprometido === objetivoPctComprometido
    ) {
      return;
    }

    this.cancelarAnimacionWallet();
    const duracionMs = 520;
    const inicioTiempo = performance.now();

    const paso = (ahora: number) => {
      const progresoLineal = Math.min(1, (ahora - inicioTiempo) / duracionMs);
      const curva = 1 - Math.pow(1 - progresoLineal, 3);

      this.saldoAnimado.set(Math.round(inicioSaldo + (objetivoSaldo - inicioSaldo) * curva));
      this.porcentajeLibreAnimado.set(
        Math.round((inicioPctLibre + (objetivoPctLibre - inicioPctLibre) * curva) * 10) / 10,
      );
      this.porcentajeComprometidoAnimado.set(
        Math.round(
          (inicioPctComprometido + (objetivoPctComprometido - inicioPctComprometido) * curva) * 10,
        ) / 10,
      );

      if (progresoLineal < 1) {
        this.animacionWalletId = requestAnimationFrame(paso);
      } else {
        this.animacionWalletId = null;
        this.saldoAnimado.set(objetivoSaldo);
        this.porcentajeLibreAnimado.set(objetivoPctLibre);
        this.porcentajeComprometidoAnimado.set(objetivoPctComprometido);
      }
    };

    this.animacionWalletId = requestAnimationFrame(paso);
  }

  alternarWalletVolteada(): void {
    this.walletVolteada.update((actual) => !actual);
  }

  posicionWallet(id: WalletCarrusel): 'activa' | 'anterior' | 'siguiente' {
    const indice = this.walletsCarrusel.findIndex((wallet) => wallet.id === id);
    const diferencia = indice - this.indiceWalletActiva();
    if (diferencia === 0) return 'activa';
    return diferencia > 0 ? 'siguiente' : 'anterior';
  }

  seleccionarWallet(id: WalletCarrusel): void {
    if (id === this.walletActiva()) return;
    this.carruselAnimado.set(true);
    this.walletActiva.set(id);
  }

  cambiarWallet(direccion: 1 | -1): void {
    const total = this.walletsCarrusel.length;
    const nuevoIndice = (this.indiceWalletActiva() + direccion + total) % total;
    this.seleccionarWallet(this.walletsCarrusel[nuevoIndice].id);
  }

  iniciarDeslizamiento(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse') return;
    this.inicioDeslizamientoX = evento.clientX;
  }

  terminarDeslizamiento(evento: PointerEvent): void {
    if (this.inicioDeslizamientoX === null) return;
    const distancia = evento.clientX - this.inicioDeslizamientoX;
    this.inicioDeslizamientoX = null;
    if (Math.abs(distancia) < 48) return;
    this.cambiarWallet(distancia < 0 ? 1 : -1);
  }

  cancelarDeslizamiento(): void {
    this.inicioDeslizamientoX = null;
  }

  alternarAhorroAcumuladoVolteado(): void {
    this.ahorroAcumuladoVolteado.update((actual) => !actual);
  }

  primerosElementos<T>(lista: T[], maximo: number): T[] {
    return lista.slice(0, maximo);
  }

  crearPrimerPerfil(): void {
    if (this.creandoPrimerPerfil()) return;
    this.intentoPrimerPerfil.set(true);

    const limpio = this.nombrePrimerPerfil().trim();
    const edad = this.edadPrimerPerfil();
    if (!limpio || edad === null) return;

    this.creandoPrimerPerfil.set(true);
    this.servicioPresupuesto
      .agregarPersona(limpio, edad)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.nombrePrimerPerfil.set('');
            this.edadPrimerPerfilTexto.set('');
            this.tocadoPrimerPerfil.set(false);
            this.tocadoEdadPrimerPerfil.set(false);
            this.intentoPrimerPerfil.set(false);
          }
        }),
        finalize(() => this.creandoPrimerPerfil.set(false)),
      )
      .subscribe();
  }

  abrirNuevoAhorroFijo(): void {
    this.categoriaEnEdicion.set(null);
    this.clasificacionInicialModal.set('ahorro_fijo');
    this.modalCategoriaAbierto.set(true);
  }

  cerrarModalCategoria(): void {
    this.modalCategoriaAbierto.set(false);
    this.categoriaEnEdicion.set(null);
    this.clasificacionInicialModal.set(null);
  }

  abrirNuevaProyeccion(): void {
    this.proyeccionEnEdicion.set(null);
    this.modalProyeccionAbierto.set(true);
  }

  editarProyeccion(proyeccion: ProyeccionCalculada): void {
    this.proyeccionEnEdicion.set(proyeccion);
    this.modalProyeccionAbierto.set(true);
  }

  cerrarModalProyeccion(): void {
    this.modalProyeccionAbierto.set(false);
    this.proyeccionEnEdicion.set(null);
  }

  fijarMesesProyeccion(proyeccion: ProyeccionCalculada, meses: number): void {
    this.actualizarMesesProyeccion(proyeccion, meses, true);
  }

  alEditarMesesProyeccion(proyeccion: ProyeccionCalculada, valor: number | string | null): void {
    if (valor === '' || valor === null || valor === undefined) return;
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero < 1 || numero > 600) return;
    const redondeado = Math.round(numero);
    if (redondeado === proyeccion.meses) return;
    this.actualizarMesesProyeccion(proyeccion, redondeado, false);
  }

  confirmarMesesProyeccion(proyeccion: ProyeccionCalculada, evento: Event): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const numero = Number(input.value);
    if (!Number.isFinite(numero) || numero < 1 || numero > 600) return;
    this.actualizarMesesProyeccion(proyeccion, Math.round(numero), true);
  }

  restaurarMesesSiInvalido(evento: Event, proyeccion: ProyeccionCalculada): void {
    const input = evento.target as HTMLInputElement | null;
    if (!input) return;
    const numero = Number(input.value);
    if (!Number.isFinite(numero) || numero < 1 || numero > 600) {
      input.value = String(proyeccion.meses);
    }
  }

  private actualizarMesesProyeccion(
    proyeccion: ProyeccionCalculada,
    meses: number,
    notificar: boolean,
  ): void {
    const personaId = this.resumen()?.persona.id;
    if (!personaId) return;

    this.servicioPresupuesto
      .actualizarProyeccion(
        proyeccion.id,
        { meses },
        proyeccion.esAutomatica
          ? {
              personaId,
              nombre: proyeccion.nombre,
              meses: proyeccion.meses,
              categoriaIds: proyeccion.categoriaIds,
            }
          : undefined,
        notificar,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  eliminarProyeccion(proyeccion: ProyeccionCalculada): void {
    if (this.procesandoProyeccionId()) return;
    this.procesandoProyeccionId.set(proyeccion.id);

    this.servicioPresupuesto
      .eliminarProyeccion(proyeccion.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.procesandoProyeccionId.set(null)),
      )
      .subscribe();
  }
}
