import { Component, inject } from '@angular/core';
import {
  NotificacionGlobalService,
  TipoNotificacion,
} from '../../services/notificacion-global.service';

@Component({
  selector: 'app-notificacion-global',
  template: `
    <div
      class="fixed bottom-20 right-4 z-50 flex w-[min(calc(100vw-2rem),23rem)] flex-col gap-2.5 pointer-events-none md:bottom-5 md:right-5"
      aria-live="polite"
      aria-atomic="false"
    >
      @for (item of servicioNotificacion.notificaciones(); track item.id) {
        <div
          class="pointer-events-auto animar-entrada flex items-start gap-3 rounded-[18px] border px-4 py-3.5 shadow-lg transition-[transform,opacity] duration-200 ease-out"
          [class]="clasesTarjeta(item.tipo)"
        >
          <span
            class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
            [class]="clasesIcono(item.tipo)"
            aria-hidden="true"
          >
            @if (item.tipo === 'exito') {
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            } @else if (item.tipo === 'advertencia') {
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            } @else if (item.tipo === 'error') {
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            } @else {
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01" />
              </svg>
            }
          </span>

          <div class="min-w-0 flex-1">
            <p class="text-[13.5px] font-semibold leading-snug">{{ item.titulo }}</p>
            @if (item.mensaje) {
              <p class="mt-0.5 text-[12.5px] leading-snug opacity-80">
                {{ item.mensaje }}
              </p>
            }
          </div>

          <button
            type="button"
            (click)="servicioNotificacion.cerrar(item.id)"
            aria-label="Cerrar notificación"
            class="mt-0.5 rounded-full p-1 opacity-75 hover:bg-black/6 hover:opacity-100 dark:hover:bg-white/10 active:scale-95 transition-[transform,background-color,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class NotificacionGlobalComponent {
  readonly servicioNotificacion = inject(NotificacionGlobalService);

  clasesTarjeta(tipo: TipoNotificacion): string {
    switch (tipo) {
      case 'exito':
        return 'bg-[#f2fbf6] dark:bg-[#122219] border-[#157f4b]/25 dark:border-[#38b876]/30 text-[#11663c] dark:text-[#86efac]';
      case 'advertencia':
        return 'bg-[#fffbeb] dark:bg-[#241e11] border-[#d97706]/25 dark:border-[#fbbf24]/30 text-[#92400e] dark:text-[#fde68a]';
      case 'error':
        return 'bg-[#fff5f5] dark:bg-[#241416] border-[#c4242a]/25 dark:border-[#e5566f]/30 text-[#9e1c22] dark:text-[#fca5a5]';
      default:
        return 'bg-[#f4f8ff] dark:bg-[#131c2b] border-[#1e62ec]/25 dark:border-[#5a96ff]/30 text-[#1e40af] dark:text-[#bfdbfe]';
    }
  }

  clasesIcono(tipo: TipoNotificacion): string {
    switch (tipo) {
      case 'exito':
        return 'bg-[#dcfce7] text-[#157f4b] dark:bg-[#38b876]/20 dark:text-[#4ade80]';
      case 'advertencia':
        return 'bg-[#fef3c7] text-[#b45309] dark:bg-[#fbbf24]/20 dark:text-[#fbbf24]';
      case 'error':
        return 'bg-[#ffedea] text-[#c4242a] dark:bg-[#e5566f]/20 dark:text-[#fca5a5]';
      default:
        return 'bg-[#e8f0fe] text-[#1e62ec] dark:bg-[#5a96ff]/20 dark:text-[#7fb1ff]';
    }
  }
}
