import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-boton-ocultar-montos',
  template: `
    <button
      type="button"
      (click)="alternar.emit()"
      [attr.aria-pressed]="oculto()"
      [attr.aria-label]="etiqueta()"
      class="flex h-7 w-7 items-center justify-center rounded-full active:scale-95 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
      [class]="clasesTono()"
    >
      @if (oculto()) {
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M3 3l18 18M10.584 10.587a2 2 0 002.828 2.826M9.363 5.365A9.466 9.466 0 0112 5c4.5 0 8.268 2.943 9.542 7a9.97 9.97 0 01-1.958 3.356M6.228 6.228A9.969 9.969 0 002.458 12c1.274 4.057 5.042 7 9.542 7 1.495 0 2.912-.325 4.184-.907"
          />
        </svg>
      } @else {
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M2.458 12C3.732 7.943 7.502 5 12 5s8.268 2.943 9.542 7c-1.274 4.057-5.042 7-9.542 7s-8.268-2.943-9.542-7z"
          />
          <circle cx="12" cy="12" r="3" />
        </svg>
      }
    </button>
  `,
})
export class BotonOcultarMontosComponent {
  readonly oculto = input.required<boolean>();
  readonly etiqueta = input.required<string>();
  readonly tono = input<'ganancia' | 'alerta' | 'ahorro' | 'neutro'>('neutro');
  readonly alternar = output<void>();

  clasesTono(): string {
    switch (this.tono()) {
      case 'ganancia':
        return 'text-[#11663c]/80 dark:text-[#4ade80]/80 hover:bg-[#157f4b]/12 dark:hover:bg-[#38b876]/20 hover:text-[#11663c] dark:hover:text-[#4ade80]';
      case 'alerta':
        return 'text-[#9e1c22]/80 dark:text-[#fca5a5]/80 hover:bg-[#c4242a]/10 hover:text-[#9e1c22] dark:hover:text-[#fca5a5]';
      case 'ahorro':
        return 'text-[#1e62ec]/80 dark:text-[#7fb1ff]/80 hover:bg-[#1e62ec]/10 dark:hover:bg-[#5a96ff]/20 hover:text-[#1e62ec] dark:hover:text-[#7fb1ff]';
      default:
        return 'text-[#57606a] dark:text-[#a3abb5] hover:bg-black/6 dark:hover:bg-white/10 hover:text-[#161b22] dark:hover:text-white';
    }
  }
}
