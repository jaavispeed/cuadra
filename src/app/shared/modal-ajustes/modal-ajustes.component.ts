import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, tap } from 'rxjs';
import { NotificacionGlobalService } from '../../services/notificacion-global.service';
import { PresupuestoService } from '../../services/presupuesto.service';
import { PreferenciaTema, TemaService } from '../../services/tema.service';
import { ModalDialogoComponent } from '../modal-dialogo/modal-dialogo.component';

@Component({
  selector: 'app-modal-ajustes',
  imports: [ModalDialogoComponent],
  template: `
    <app-modal-dialogo
      [abierto]="abierto()"
      titulo="Ajustes y respaldo"
      subtitulo="Todo se guarda localmente en tu navegador en pesos chilenos (CLP)."
      tamano="md"
      (cerrado)="cerrado.emit()"
    >
      <div class="space-y-6">
        <section>
          <h2 class="text-[14px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
            Apariencia
          </h2>
          <p class="mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
            Elige modo claro, oscuro o sigue la preferencia de tu sistema.
          </p>

          <div
            class="mt-3 grid grid-cols-3 rounded-[14px] bg-[#f5f7fa] dark:bg-[#1e2025] p-1"
            role="group"
            aria-label="Apariencia visual"
          >
            @for (opcion of opcionesTema; track opcion.valor) {
              <button
                type="button"
                (click)="seleccionarTema(opcion.valor)"
                [attr.aria-pressed]="servicioTema.preferencia() === opcion.valor"
                class="min-h-[36px] rounded-[10px] px-3 text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                [class]="
                  servicioTema.preferencia() === opcion.valor
                    ? 'bg-white dark:bg-[#2a2d34] text-[#161b22] dark:text-[#f3f4f6]'
                    : 'text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-white'
                "
              >
                {{ opcion.etiqueta }}
              </button>
            }
          </div>
        </section>

        <section class="border-t border-[#eef2f7] dark:border-white/8 pt-5">
          <h2 class="text-[14px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
            Exportar y respaldar
          </h2>
          <p class="mt-0.5 text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
            Descarga una copia de seguridad de tus datos o restaura un archivo JSON.
          </p>

          <div class="mt-3.5 flex flex-wrap gap-2.5">
            <button
              type="button"
              (click)="exportar()"
              [disabled]="procesando()"
              class="min-h-[38px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            >
              Exportar JSON
            </button>

            <label
              class="inline-flex min-h-[38px] cursor-pointer items-center rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 transition-[transform,background-color] duration-150"
            >
              <span>Importar JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                (change)="alSeleccionarArchivo($event)"
                class="sr-only"
              />
            </label>
          </div>
        </section>
      </div>
    </app-modal-dialogo>
  `,
})
export class ModalAjustesComponent {
  readonly abierto = input<boolean>(false);
  readonly cerrado = output<void>();

  readonly servicioTema = inject(TemaService);
  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly notificacion = inject(NotificacionGlobalService);
  private readonly destroyRef = inject(DestroyRef);

  readonly procesando = signal<boolean>(false);

  readonly opcionesTema: { valor: PreferenciaTema; etiqueta: string }[] = [
    { valor: 'sistema', etiqueta: 'Sistema' },
    { valor: 'claro', etiqueta: 'Claro' },
    { valor: 'oscuro', etiqueta: 'Oscuro' },
  ];

  seleccionarTema(tema: PreferenciaTema): void {
    this.servicioTema.establecerPreferencia(tema);
    this.notificacion.mostrarInfo('Apariencia actualizada');
  }

  exportar(): void {
    if (this.procesando()) return;
    this.procesando.set(true);

    this.servicioPresupuesto
      .exportarRespaldoJson()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.procesando.set(false)),
      )
      .subscribe();
  }

  alSeleccionarArchivo(evento: Event): void {
    const inputEl = evento.target as HTMLInputElement;
    const archivo = inputEl.files?.[0];
    if (!archivo) return;

    const lector = new FileReader();
    lector.onload = () => {
      const texto = typeof lector.result === 'string' ? lector.result : '';
      this.procesando.set(true);
      this.servicioPresupuesto
        .importarRespaldoJson(texto)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          tap((exito) => {
            if (exito) {
              this.cerrado.emit();
            }
          }),
          finalize(() => this.procesando.set(false)),
        )
        .subscribe();
    };
    lector.onerror = () => {
      this.notificacion.mostrarError('No se pudo leer el archivo seleccionado');
    };
    lector.readAsText(archivo);
    inputEl.value = '';
  }
}
