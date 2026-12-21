import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize, tap } from 'rxjs';
import { CategoriaPresupuesto, ProyeccionCalculada } from '../../../models/presupuesto.model';
import { PresupuestoService } from '../../../services/presupuesto.service';
import { ModalDialogoComponent } from '../../../shared/modal-dialogo/modal-dialogo.component';
import { FormatoMonedaPipe } from '../../../shared/pipes/formato-moneda.pipe';

@Component({
  selector: 'app-modal-proyeccion',
  imports: [ModalDialogoComponent, FormsModule, FormatoMonedaPipe],
  template: `
    <app-modal-dialogo
      [abierto]="abierto()"
      [titulo]="esEdicion() ? 'Editar proyección' : 'Nuevo cuadro de proyección'"
      subtitulo="Elige el nombre, los meses a proyectar y qué categorías de ahorro incluir."
      tamano="md"
      (cerrado)="cerrar()"
    >
      <form id="formulario-proyeccion" (ngSubmit)="guardar()" novalidate class="space-y-4">
        <div>
          <label
            for="proyeccion-nombre"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Nombre del cuadro <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <input
            id="proyeccion-nombre"
            name="nombreProyeccion"
            type="text"
            required
            autofocus
            maxlength="55"
            [ngModel]="nombre()"
            (ngModelChange)="nombre.set($event)"
            (blur)="tocadoNombre.set(true)"
            placeholder="Ej. Ahorro Fintual, Fondo emergencia, Viaje"
            [attr.aria-invalid]="mostrarErrorNombre() ? 'true' : null"
            class="mt-1.5 min-h-[44px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[15.5px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          />
          @if (mostrarErrorNombre()) {
            <p class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa un nombre para identificar este cuadro.
            </p>
          }
        </div>

        <div>
          <label
            for="proyeccion-meses"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Horizonte en meses <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <div class="mt-1.5 flex flex-wrap items-center gap-2">
            <input
              id="proyeccion-meses"
              name="mesesProyeccion"
              type="number"
              min="1"
              max="600"
              step="1"
              inputmode="numeric"
              required
              [ngModel]="mesesTexto()"
              (ngModelChange)="mesesTexto.set($event)"
              (blur)="tocadoMeses.set(true)"
              class="cifras-tabulares min-h-[42px] w-28 rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[15.5px] font-semibold text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            />
            <div class="flex flex-wrap gap-1.5">
              @for (preset of presetsMeses; track preset) {
                <button
                  type="button"
                  (click)="mesesTexto.set(preset + '')"
                  [attr.aria-pressed]="mesesNumerico() === preset"
                  class="cifras-tabulares min-h-[34px] rounded-full border px-3 text-[12.5px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    mesesNumerico() === preset
                      ? 'border-[#1e62ec] bg-[#eef4ff] text-[#1e62ec] dark:border-[#5a96ff] dark:bg-[#5a96ff]/16 dark:text-[#7fb1ff]'
                      : 'border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-[#f3f4f6]'
                  "
                >
                  {{ preset }}m
                </button>
              }
            </div>
          </div>
          @if (mostrarErrorMeses()) {
            <p class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa una cantidad de meses entre 1 y 600.
            </p>
          }
        </div>

        <div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
              Categorías incluidas en este cálculo
            </span>
            @if (categoriasOtrosActivos().length > 0) {
              <button
                type="button"
                (click)="mostrarTodasCategorias.set(!mostrarTodasCategorias())"
                class="text-[12px] font-medium text-[#1e62ec] dark:text-[#7fb1ff] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                {{ mostrarTodasCategorias() ? 'Ver solo ahorros' : 'Incluir otras categorías' }}
              </button>
            }
          </div>

          @if (categoriasListables().length === 0) {
            <p class="mt-2 rounded-[14px] bg-[#f8fafc] dark:bg-[#1e2025]/60 p-3.5 text-[13px] text-[#57606a] dark:text-[#a3abb5]">
              No tienes categorías activas de ahorro aún. Crea una categoría clasificada como
              <strong class="font-medium text-[#161b22] dark:text-[#f3f4f6]">Ahorro fijo</strong>
              para proyectarla aquí.
            </p>
          } @else {
            <div class="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
              @for (cat of categoriasListables(); track cat.id) {
                @let seleccionada = idsSeleccionados().includes(cat.id);
                <button
                  type="button"
                  (click)="alternarCategoria(cat.id)"
                  [attr.aria-pressed]="seleccionada"
                  class="flex w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                  [class]="
                    seleccionada
                      ? 'border-[#1e62ec]/40 bg-[#eef4ff]/70 dark:border-[#5a96ff]/45 dark:bg-[#5a96ff]/12'
                      : 'border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#1e2025] hover:bg-[#f8fafc] dark:hover:bg-white/[0.05]'
                  "
                >
                  <div class="flex min-w-0 items-center gap-2.5">
                    <span
                      class="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors"
                      [class]="
                        seleccionada
                          ? 'border-[#1e62ec] bg-[#1e62ec] text-white dark:border-[#5a96ff] dark:bg-[#5a96ff] dark:text-[#0d0e10]'
                          : 'border-[#cbd5e1] dark:border-white/25 bg-white dark:bg-transparent'
                      "
                      aria-hidden="true"
                    >
                      @if (seleccionada) {
                        <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      }
                    </span>
                    <span
                      class="h-2.5 w-2.5 shrink-0 rounded-full"
                      [style.background-color]="cat.color"
                      aria-hidden="true"
                    ></span>
                    <span class="truncate text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
                      {{ cat.nombre }}
                    </span>
                  </div>
                  <span class="cifras-tabulares shrink-0 text-[13px] font-semibold text-[#161b22] dark:text-[#f3f4f6]">
                    {{ cat.monto | formatoMoneda }}/mes
                  </span>
                </button>
              }
            </div>
          }

          @if (mostrarErrorSeleccion()) {
            <p class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Selecciona al menos una categoría para calcular la proyección.
            </p>
          }
        </div>

        <div class="rounded-[16px] bg-[#f8fafc] dark:bg-[#1e2025]/70 px-4 py-3">
          <p class="text-[12px] text-[#57606a] dark:text-[#a3abb5]">
            Vista previa estimada
          </p>
          <p class="cifras-tabulares mt-0.5 text-[15px] font-semibold text-[#1e62ec] dark:text-[#7fb1ff]">
            De aquí a {{ mesesSeguro() }} {{ mesesSeguro() === 1 ? 'mes' : 'meses' }}:
            {{ montoProyectadoPreview() | formatoMoneda }}
          </p>
          <p class="cifras-tabulares text-[12px] text-[#57606a] dark:text-[#a3abb5]">
            Base mensual seleccionada: {{ montoMensualPreview() | formatoMoneda }}/mes
          </p>
        </div>
      </form>

      <div
        footer
        class="flex items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 px-6 py-4"
      >
        <button
          type="button"
          (click)="cerrar()"
          [disabled]="guardando()"
          class="min-h-[40px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Cancelar
        </button>

        <button
          type="submit"
          form="formulario-proyeccion"
          [disabled]="guardando()"
          class="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          @if (guardando()) {
            <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
            <span>Guardando...</span>
          } @else {
            <span>{{ esEdicion() ? 'Guardar cambios' : 'Crear proyección' }}</span>
          }
        </button>
      </div>
    </app-modal-dialogo>
  `,
})
export class ModalProyeccionComponent {
  readonly abierto = input<boolean>(false);
  readonly personaId = input.required<string>();
  readonly proyeccionEditar = input<ProyeccionCalculada | null>(null);
  readonly cerrado = output<void>();

  private readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly presetsMeses = [6, 12, 24, 36] as const;

  readonly nombre = signal<string>('');
  readonly mesesTexto = signal<string>('12');
  readonly idsSeleccionados = signal<string[]>([]);
  readonly mostrarTodasCategorias = signal<boolean>(false);
  readonly tocadoNombre = signal<boolean>(false);
  readonly tocadoMeses = signal<boolean>(false);
  readonly intentoEnvio = signal<boolean>(false);
  readonly guardando = signal<boolean>(false);

  readonly esEdicion = computed(() => this.proyeccionEditar() !== null);

  readonly categoriasAhorroActivas = computed<CategoriaPresupuesto[]>(() =>
    this.servicioPresupuesto
      .categoriasPersonaActiva()
      .filter((c) => c.activa && this.servicioPresupuesto.esCategoriaAhorro(c)),
  );

  readonly categoriasOtrosActivos = computed<CategoriaPresupuesto[]>(() =>
    this.servicioPresupuesto
      .categoriasPersonaActiva()
      .filter((c) => c.activa && !this.servicioPresupuesto.esCategoriaAhorro(c)),
  );

  readonly categoriasListables = computed<CategoriaPresupuesto[]>(() => {
    const ahorros = this.categoriasAhorroActivas();
    if (this.mostrarTodasCategorias() || ahorros.length === 0) {
      return this.servicioPresupuesto.categoriasPersonaActiva().filter((c) => c.activa);
    }
    return ahorros;
  });

  readonly mesesNumerico = computed(() => {
    const parsed = Number(this.mesesTexto());
    return Number.isFinite(parsed) ? Math.round(parsed) : 0;
  });

  readonly mesesSeguro = computed(() => Math.max(1, Math.min(600, this.mesesNumerico() || 1)));

  readonly montoMensualPreview = computed(() => {
    const ids = this.idsSeleccionados();
    return this.servicioPresupuesto
      .categoriasPersonaActiva()
      .filter((c) => c.activa && ids.includes(c.id))
      .reduce((acum, c) => acum + c.monto, 0);
  });

  readonly montoProyectadoPreview = computed(() =>
    Math.round(this.montoMensualPreview() * this.mesesSeguro() * 100) / 100,
  );

  readonly mostrarErrorNombre = computed(
    () => (this.tocadoNombre() || this.intentoEnvio()) && !this.nombre().trim(),
  );

  readonly mostrarErrorMeses = computed(() => {
    if (!this.tocadoMeses() && !this.intentoEnvio()) return false;
    const val = Number(this.mesesTexto());
    return this.mesesTexto() === '' || !Number.isFinite(val) || val < 1 || val > 600;
  });

  readonly mostrarErrorSeleccion = computed(
    () => this.intentoEnvio() && this.idsSeleccionados().length === 0,
  );

  constructor() {
    effect(() => {
      if (!this.abierto()) return;

      const editar = this.proyeccionEditar();
      this.tocadoNombre.set(false);
      this.tocadoMeses.set(false);
      this.intentoEnvio.set(false);

      if (editar) {
        this.nombre.set(editar.nombre);
        this.mesesTexto.set(String(editar.meses));
        this.idsSeleccionados.set([...editar.categoriaIds]);
        const tieneNoAhorro = editar.categoriaIds.some((id) =>
          this.categoriasOtrosActivos().some((c) => c.id === id),
        );
        this.mostrarTodasCategorias.set(tieneNoAhorro);
      } else {
        const ahorros = this.categoriasAhorroActivas();
        this.nombre.set(ahorros.length === 1 ? ahorros[0].nombre : 'Meta de ahorro');
        this.mesesTexto.set('12');
        this.idsSeleccionados.set(ahorros.length > 0 ? [ahorros[0].id] : []);
        this.mostrarTodasCategorias.set(ahorros.length === 0);
      }
    });
  }

  alternarCategoria(categoriaId: string): void {
    this.idsSeleccionados.update((actuales) =>
      actuales.includes(categoriaId)
        ? actuales.filter((id) => id !== categoriaId)
        : [...actuales, categoriaId],
    );
  }

  guardar(): void {
    if (this.guardando()) return;
    this.intentoEnvio.set(true);

    const nombreLimpio = this.nombre().trim();
    const mesesVal = Math.round(Number(this.mesesTexto()));
    const ids = this.idsSeleccionados();

    if (
      !nombreLimpio ||
      !Number.isFinite(mesesVal) ||
      mesesVal < 1 ||
      mesesVal > 600 ||
      ids.length === 0
    ) {
      return;
    }

    this.guardando.set(true);
    const editar = this.proyeccionEditar();

    const flujo$ = editar
      ? this.servicioPresupuesto.actualizarProyeccion(
          editar.id,
          {
            nombre: nombreLimpio,
            meses: mesesVal,
            categoriaIds: ids,
          },
          editar.esAutomatica
            ? {
                personaId: this.personaId(),
                nombre: editar.nombre,
                meses: editar.meses,
                categoriaIds: editar.categoriaIds,
              }
            : undefined,
        )
      : this.servicioPresupuesto.agregarProyeccion({
          personaId: this.personaId(),
          nombre: nombreLimpio,
          meses: mesesVal,
          categoriaIds: ids,
        });

    flujo$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.cerrar();
          }
        }),
        finalize(() => this.guardando.set(false)),
      )
      .subscribe();
  }

  cerrar(): void {
    this.cerrado.emit();
  }
}
