import { Component, computed, effect, input, signal } from '@angular/core';
import { ElementoDistribucion } from '../../models/presupuesto.model';
import { FormatoMonedaPipe } from '../pipes/formato-moneda.pipe';

interface SegmentoAnillo {
  elemento: ElementoDistribucion;
  longitudTrazo: number;
  desplazamiento: number;
}

@Component({
  selector: 'app-grafico-anillo-distribucion',
  imports: [FormatoMonedaPipe],
  template: `
    <div class="flex flex-col">
      <div class="flex items-baseline justify-between gap-3">
        <p class="text-[13px] text-[#57606a] dark:text-[#a3abb5]">
          {{ subtitulo() }}
        </p>
        <span
          class="cifras-tabulares shrink-0 text-[14px] font-semibold"
          [class]="
            tipo() === 'suma'
              ? 'text-[#157f4b] dark:text-[#4ade80]'
              : 'text-[#161b22] dark:text-[#f3f4f6]'
          "
        >
          @if (ocultarMontos()) {
            ••••••
          } @else {
            {{ total() | formatoMoneda: tipo() === 'suma' }}
          }
        </span>
      </div>

      @if (elementos().length === 0 || total() === 0) {
        <div class="mt-6 flex flex-col items-center justify-center gap-3 py-8 text-center">
          <svg
            class="h-24 w-24 text-[#e6eaf0] dark:text-white/10"
            viewBox="0 0 120 120"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" stroke-width="8" />
          </svg>
          <p class="max-w-[26ch] text-[13.5px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
            {{ textoVacio() }}
          </p>
        </div>
      } @else {
        <div class="mt-6 flex flex-col items-center gap-6">
          <div class="relative flex h-44 w-44 items-center justify-center">
            <svg
              class="h-full w-full -rotate-90"
              viewBox="0 0 140 140"
              role="img"
              [attr.aria-label]="titulo() + ': total ' + (total() | formatoMoneda)"
            >
              <circle
                cx="70"
                cy="70"
                [attr.r]="radio"
                fill="none"
                class="stroke-[#eef2f7] dark:stroke-white/[0.08]"
                [attr.stroke-width]="grosor"
              />
              @for (seg of segmentos(); track seg.elemento.id) {
                <circle
                  cx="70"
                  cy="70"
                  [attr.r]="radio"
                  fill="none"
                  [attr.stroke]="seg.elemento.color"
                  [attr.stroke-width]="elementoActivo()?.id === seg.elemento.id ? grosor + 3 : grosor"
                  [attr.stroke-dasharray]="seg.longitudTrazo + ' ' + circunferencia"
                  [attr.stroke-dashoffset]="-seg.desplazamiento"
                  stroke-linecap="round"
                  class="animar-anillo cursor-pointer"
                  [style.opacity]="
                    elementoActivo() && elementoActivo()?.id !== seg.elemento.id ? 0.3 : 1
                  "
                  (mouseenter)="idActivo.set(seg.elemento.id)"
                  (mouseleave)="idActivo.set(null)"
                  (click)="alternarSeleccion(seg.elemento.id)"
                />
              }
            </svg>

            <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
              @if (elementoActivo(); as activo) {
                <span class="max-w-[112px] truncate text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                  {{ activo.nombre }}
                </span>
                <span class="cifras-tabulares mt-0.5 text-[16px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                  {{ ocultarMontos() ? '••••••' : (activo.monto | formatoMoneda) }}
                </span>
                <span class="cifras-tabulares text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                  {{ activo.porcentaje }}%
                </span>
              } @else {
                <span class="text-[12px] font-medium text-[#57606a] dark:text-[#a3abb5]">
                  Total
                </span>
                <span class="cifras-tabulares mt-0.5 text-[17px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                  {{ ocultarMontos() ? '••••••' : (total() | formatoMoneda) }}
                </span>
                <span class="text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                  {{ elementos().length }} {{ elementos().length === 1 ? 'categoría' : 'categorías' }}
                </span>
              }
            </div>
          </div>

          <ul class="w-full space-y-2">
            @for (item of elementosPaginados(); track item.id) {
              <li>
                <button
                  type="button"
                  (mouseenter)="idActivo.set(item.id)"
                  (mouseleave)="idActivo.set(null)"
                  (focus)="idActivo.set(item.id)"
                  (blur)="idActivo.set(null)"
                  (click)="alternarSeleccion(item.id)"
                  class="w-full rounded-[14px] px-3 py-2 text-left transition-[background-color,transform] duration-150 ease-out active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    elementoActivo()?.id === item.id
                      ? 'bg-[#eef2f7] dark:bg-white/[0.08]'
                      : 'hover:bg-[#f5f7fa] dark:hover:bg-white/[0.04]'
                  "
                >
                  <div class="flex items-center justify-between gap-2 text-[13.5px]">
                    <div class="flex min-w-0 items-center gap-2">
                      <span
                        class="h-2.5 w-2.5 shrink-0 rounded-full"
                        [style.background-color]="item.color"
                        aria-hidden="true"
                      ></span>
                      <span class="truncate font-medium text-[#161b22] dark:text-[#f3f4f6]">
                        {{ item.nombre }}
                      </span>
                    </div>
                    <div class="cifras-tabulares shrink-0 text-right">
                      <span class="font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                        {{
                          (item.esAhorro ? ocultarAhorro() : ocultarMontos())
                            ? '••••••'
                            : (item.monto | formatoMoneda)
                        }}
                      </span>
                      <span class="ml-1.5 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                        {{ item.porcentaje }}%
                      </span>
                    </div>
                  </div>

                  <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#eef2f7] dark:bg-white/[0.07]">
                    <div
                      class="animar-barra h-full rounded-full"
                      [style.width.%]="item.porcentaje"
                      [style.background-color]="item.color"
                    ></div>
                  </div>
                </button>
              </li>
            }
          </ul>

          @if (totalPaginas() > 1) {
            <div class="flex w-full items-center justify-between gap-2 border-t border-[#eef2f7] dark:border-white/8 pt-3.5">
              <span class="cifras-tabulares text-[12px] text-[#57606a] dark:text-[#a3abb5]">
                Página {{ paginaSegura() }} de {{ totalPaginas() }}
              </span>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  (click)="cambiarPagina(paginaSegura() - 1)"
                  [disabled]="paginaSegura() <= 1"
                  aria-label="Página anterior de distribución"
                  class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  (click)="cambiarPagina(paginaSegura() + 1)"
                  [disabled]="paginaSegura() >= totalPaginas()"
                  aria-label="Página siguiente de distribución"
                  class="min-h-[32px] rounded-full border border-[#e6eaf0] dark:border-white/12 px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.06] active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                >
                  Siguiente
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class GraficoAnilloDistribucionComponent {
  readonly titulo = input.required<string>();
  readonly subtitulo = input.required<string>();
  readonly tipo = input.required<'suma' | 'resta'>();
  readonly total = input.required<number>();
  readonly elementos = input.required<ElementoDistribucion[]>();
  readonly textoVacio = input.required<string>();
  readonly ocultarMontos = input<boolean>(false);
  readonly ocultarAhorro = input<boolean>(false);

  readonly radio = 56;
  readonly grosor = 10;
  readonly circunferencia = 2 * Math.PI * this.radio;
  readonly tamanoPagina = 5;

  readonly idActivo = signal<string | null>(null);
  readonly paginaActual = signal<number>(1);

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.elementos().length / this.tamanoPagina)),
  );

  readonly paginaSegura = computed(() =>
    Math.min(this.paginaActual(), this.totalPaginas()),
  );

  readonly elementosPaginados = computed(() => {
    const inicio = (this.paginaSegura() - 1) * this.tamanoPagina;
    return this.elementos().slice(inicio, inicio + this.tamanoPagina);
  });

  readonly elementoActivo = computed<ElementoDistribucion | null>(() => {
    const id = this.idActivo();
    if (!id) return null;
    return this.elementos().find((e) => e.id === id) ?? null;
  });

  readonly segmentos = computed<SegmentoAnillo[]>(() => {
    const lista = this.elementos();
    const totalActual = this.total();
    if (totalActual <= 0 || lista.length === 0) return [];

    const separacion = lista.length > 1 ? 6 : 0;
    let acumulado = 0;

    return lista.map((elemento) => {
      const proporcion = elemento.monto / totalActual;
      const longitudBruta = proporcion * this.circunferencia;
      const longitudTrazo = Math.max(0, longitudBruta - separacion);
      const segmento: SegmentoAnillo = {
        elemento,
        longitudTrazo,
        desplazamiento: acumulado,
      };
      acumulado += longitudBruta;
      return segmento;
    });
  });

  constructor() {
    effect(() => {
      this.tipo();
      this.paginaActual.set(1);
      this.idActivo.set(null);
    });
  }

  cambiarPagina(nuevaPagina: number): void {
    const acotada = Math.max(1, Math.min(nuevaPagina, this.totalPaginas()));
    this.paginaActual.set(acotada);
  }

  alternarSeleccion(id: string): void {
    const nuevoId = this.idActivo() === id ? null : id;
    this.idActivo.set(nuevoId);

    if (nuevoId) {
      const indice = this.elementos().findIndex((e) => e.id === nuevoId);
      if (indice >= 0) {
        this.paginaActual.set(Math.floor(indice / this.tamanoPagina) + 1);
      }
    }
  }
}
