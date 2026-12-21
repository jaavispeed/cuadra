import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { COLORES_CATEGORIA_SUGERIDOS } from '../../services/presupuesto.service';
import { generarColorRgbAleatorio } from '../utilidades/colores-rgb';

@Component({
  selector: 'app-selector-color',
  imports: [FormsModule],
  template: `
    <div>
      <span class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
        {{ etiqueta() }}
      </span>
      <div class="mt-2.5 flex flex-wrap items-center gap-2.5">
        @for (tono of coloresSugeridos; track tono) {
          <button
            type="button"
            (click)="seleccionar(tono)"
            [attr.aria-label]="'Seleccionar color ' + tono"
            [attr.aria-pressed]="colorSeleccionado() === tono"
            class="h-8 w-8 rounded-full border-2 transition-transform duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            [style.background-color]="tono"
            [class]="
              colorSeleccionado() === tono
                ? 'scale-110 border-[#161b22] dark:border-white'
                : 'border-transparent hover:scale-105'
            "
          ></button>
        }

        <button
          type="button"
          (click)="generarAleatorio()"
          aria-label="Elegir color aleatorio"
          class="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3 text-[12px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.08] active:scale-95 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          <span
            class="h-3 w-3 shrink-0 rounded-full border border-black/10 dark:border-white/20"
            [style.background-color]="colorSeleccionado()"
            aria-hidden="true"
          ></span>
          <span>Aleatorio</span>
        </button>

        <label
          class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e6eaf0] dark:border-white/15 px-3 text-[12px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/[0.08] transition-colors duration-150"
          title="Elegir color personalizado"
        >
          <input
            type="color"
            [ngModel]="colorSeleccionado()"
            [ngModelOptions]="{ standalone: true }"
            (ngModelChange)="seleccionar($event)"
            name="colorPersonalizado"
            class="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
          <span>Otro</span>
        </label>
      </div>
    </div>
  `,
})
export class SelectorColorComponent {
  readonly colorSeleccionado = input.required<string>();
  readonly etiqueta = input<string>('Color en el gráfico');
  readonly colorCambiado = output<string>();

  readonly coloresSugeridos = COLORES_CATEGORIA_SUGERIDOS;

  seleccionar(nuevoColor: string): void {
    this.colorCambiado.emit(nuevoColor);
  }

  generarAleatorio(): void {
    const candidato = generarColorRgbAleatorio([this.colorSeleccionado()]);
    this.colorCambiado.emit(candidato);
  }
}
