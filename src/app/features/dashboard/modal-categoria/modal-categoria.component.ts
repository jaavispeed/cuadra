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
import {
  CategoriaPresupuesto,
  ClasificacionCategoria,
  PlantillaCategoriaFija,
  TipoCategoria,
} from '../../../models/presupuesto.model';
import {
  PLANTILLAS_CATEGORIAS_FIJAS,
  PresupuestoService,
} from '../../../services/presupuesto.service';
import { ModalDialogoComponent } from '../../../shared/modal-dialogo/modal-dialogo.component';
import { SelectorColorComponent } from '../../../shared/selector-color/selector-color.component';
import {
  aplicarFormatoMontoEnEvento,
  formatearMontoInputDesdeNumero,
  parsearMontoInput,
} from '../../../shared/utilidades/formato-monto-input';

@Component({
  selector: 'app-modal-categoria',
  imports: [ModalDialogoComponent, SelectorColorComponent, FormsModule],
  template: `
    <app-modal-dialogo
      [abierto]="abierto()"
      [titulo]="esEdicion() ? 'Editar categoría' : 'Nueva categoría mensual'"
      [subtitulo]="
        esEdicion()
          ? 'Actualiza el nombre, tipo, monto o color en la distribución.'
          : 'Elige si esta categoría suma a tus ganancias o resta como gasto o ahorro.'
      "
      tamano="md"
      (cerrado)="cerrar()"
    >
      <form id="formulario-categoria" (ngSubmit)="guardar()" novalidate class="space-y-4">
        <div>
          <label
            for="categoria-nombre"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Nombre de la categoría <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <input
            id="categoria-nombre"
            name="nombre"
            type="text"
            required
            autofocus
            maxlength="60"
            [ngModel]="nombre()"
            (ngModelChange)="alCambiarNombre($event)"
            (blur)="tocadoNombre.set(true)"
            placeholder="Ej. Sueldo, Ahorro, Supermercado, Gimnasio"
            [attr.aria-invalid]="mostrarErrorNombre() ? 'true' : null"
            [attr.aria-describedby]="mostrarErrorNombre() ? 'error-categoria-nombre' : null"
            class="mt-2 min-h-[44px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          />
          @if (mostrarErrorNombre()) {
            <p id="error-categoria-nombre" class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa un nombre para identificar esta categoría.
            </p>
          }
        </div>

        <fieldset>
          <legend class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
            Tipo en tu billetera mensual
          </legend>
          <div class="mt-2 grid grid-cols-2 gap-2.5">
            <label
              class="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border px-3 py-2 text-[14px] font-medium transition-[background-color,border-color,transform] duration-150 active:scale-97"
              [class]="
                tipo() === 'suma'
                  ? 'border-[#157f4b] bg-[#e6f7ee] text-[#11663c] dark:border-[#38b876] dark:bg-[#38b876]/16 dark:text-[#4ade80]'
                  : 'border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] text-[#161b22] dark:text-[#f3f4f6]'
              "
            >
              <input
                type="radio"
                name="tipoCategoria"
                value="suma"
                [checked]="tipo() === 'suma'"
                (change)="cambiarTipo('suma')"
                class="sr-only"
              />
              <span class="h-2.5 w-2.5 rounded-full bg-[#157f4b] dark:bg-[#38b876]"></span>
              <span>+ Ganancia</span>
            </label>

            <label
              class="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border px-3 py-2 text-[14px] font-medium transition-[background-color,border-color,transform] duration-150 active:scale-97"
              [class]="
                tipo() === 'resta'
                  ? 'border-[#161b22] bg-[#f1f4f8] text-[#161b22] dark:border-white/40 dark:bg-white/12 dark:text-[#f3f4f6]'
                  : 'border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] text-[#161b22] dark:text-[#f3f4f6]'
              "
            >
              <input
                type="radio"
                name="tipoCategoria"
                value="resta"
                [checked]="tipo() === 'resta'"
                (change)="cambiarTipo('resta')"
                class="sr-only"
              />
              <span class="h-2.5 w-2.5 rounded-full bg-[#57606a] dark:bg-[#a3abb5]"></span>
              <span>- Gasto o ahorro</span>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]">
            Categoría fija (para proyecciones y datos)
          </legend>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            @for (plantilla of plantillasDisponibles(); track plantilla.clave) {
              <button
                type="button"
                (click)="seleccionarPlantilla(plantilla)"
                [attr.aria-pressed]="clasificacion() === plantilla.clave"
                class="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-97 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
                [class]="
                  clasificacion() === plantilla.clave
                    ? plantilla.esAhorro
                      ? 'border-[#1e62ec] bg-[#eef4ff] text-[#1e62ec] dark:border-[#5a96ff] dark:bg-[#5a96ff]/16 dark:text-[#7fb1ff]'
                      : 'border-[#161b22] bg-[#f1f4f8] text-[#161b22] dark:border-white/40 dark:bg-white/12 dark:text-[#f3f4f6]'
                    : 'border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] text-[#57606a] dark:text-[#a3abb5] hover:text-[#161b22] dark:hover:text-[#f3f4f6]'
                "
              >
                <span
                  class="h-2 w-2 rounded-full"
                  [style.background-color]="plantilla.colorSugerido"
                  aria-hidden="true"
                ></span>
                <span>{{ plantilla.etiqueta }}</span>
              </button>
            }
          </div>
          @if (plantillaActiva(); as activa) {
            <p class="mt-2 text-[12px] text-[#57606a] dark:text-[#a3abb5]">
              {{ activa.descripcion }}
            </p>
          }
        </fieldset>

        <div>
          <label
            for="categoria-monto"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Monto mensual fijo ($ CLP)
            <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <div class="relative mt-2">
            <span
              class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-[#57606a] dark:text-[#a3abb5]"
              aria-hidden="true"
            >
              $
            </span>
            <input
              id="categoria-monto"
              name="monto"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              required
              [value]="montoTexto()"
              (input)="alCambiarMonto($event)"
              (blur)="tocadoMonto.set(true)"
              placeholder="0"
              [attr.aria-invalid]="mostrarErrorMonto() ? 'true' : null"
              [attr.aria-describedby]="mostrarErrorMonto() ? 'error-categoria-monto' : null"
              class="cifras-tabulares min-h-[44px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] pl-7 pr-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
            />
          </div>
          @if (mostrarErrorMonto()) {
            <p id="error-categoria-monto" class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa un monto válido igual o mayor a 0.
            </p>
          }
        </div>

        <app-selector-color
          [colorSeleccionado]="color()"
          (colorCambiado)="color.set($event)"
        />
      </form>

      <div
        footer
        class="flex items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 px-6 py-4"
      >
        <button
          type="button"
          (click)="cerrar()"
          [disabled]="guardando()"
          class="min-h-[40px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Cancelar
        </button>

        <button
          type="submit"
          form="formulario-categoria"
          [disabled]="guardando()"
          class="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          @if (guardando()) {
            <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
            <span>Guardando...</span>
          } @else {
            <span>{{ esEdicion() ? 'Guardar cambios' : 'Agregar categoría' }}</span>
          }
        </button>
      </div>
    </app-modal-dialogo>
  `,
})
export class ModalCategoriaComponent {
  readonly abierto = input<boolean>(false);
  readonly personaId = input.required<string>();
  readonly categoriaEditar = input<CategoriaPresupuesto | null>(null);
  readonly clasificacionInicial = input<ClasificacionCategoria | null>(null);
  readonly cerrado = output<void>();

  readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly nombre = signal<string>('');
  readonly tipo = signal<TipoCategoria>('resta');
  readonly clasificacion = signal<ClasificacionCategoria>('otro_gasto');
  readonly montoTexto = signal<string>('');
  readonly color = signal<string>('#0071e3');
  readonly tocadoNombre = signal<boolean>(false);
  readonly tocadoMonto = signal<boolean>(false);
  readonly intentoEnvio = signal<boolean>(false);
  readonly guardando = signal<boolean>(false);

  readonly esEdicion = computed(() => this.categoriaEditar() !== null);

  readonly plantillasDisponibles = computed(() =>
    PLANTILLAS_CATEGORIAS_FIJAS.filter((p) => p.tipo === this.tipo()),
  );

  readonly plantillaActiva = computed(
    () => PLANTILLAS_CATEGORIAS_FIJAS.find((p) => p.clave === this.clasificacion()) ?? null,
  );

  readonly mostrarErrorNombre = computed(
    () => (this.tocadoNombre() || this.intentoEnvio()) && !this.nombre().trim(),
  );

  readonly mostrarErrorMonto = computed(() => {
    if (!this.tocadoMonto() && !this.intentoEnvio()) return false;
    return parsearMontoInput(this.montoTexto()) === null;
  });

  constructor() {
    effect(() => {
      if (!this.abierto()) return;

      const editar = this.categoriaEditar();
      this.tocadoNombre.set(false);
      this.tocadoMonto.set(false);
      this.intentoEnvio.set(false);

      if (editar) {
        this.nombre.set(editar.nombre);
        this.tipo.set(editar.tipo);
        this.clasificacion.set(this.servicioPresupuesto.obtenerClasificacionEfectiva(editar));
        this.montoTexto.set(formatearMontoInputDesdeNumero(editar.monto));
        this.color.set(editar.color);
      } else {
        const presetInicial = this.clasificacionInicial();
        const plantilla = presetInicial
          ? this.servicioPresupuesto.obtenerPlantilla(presetInicial)
          : undefined;
        if (plantilla) {
          this.tipo.set(plantilla.tipo);
          this.clasificacion.set(plantilla.clave);
          this.nombre.set(plantilla.nombreSugerido);
          this.color.set(plantilla.colorSugerido);
        } else {
          this.nombre.set('');
          this.tipo.set('resta');
          this.clasificacion.set('otro_gasto');
          this.color.set('#0071e3');
        }
        this.montoTexto.set('');
      }
    });
  }

  seleccionarPlantilla(plantilla: PlantillaCategoriaFija): void {
    const anterior = this.plantillaActiva();
    const nombreActual = this.nombre().trim();
    this.clasificacion.set(plantilla.clave);

    if (!this.esEdicion()) {
      const esNombrePorDefecto =
        !nombreActual || (anterior !== null && nombreActual === anterior.nombreSugerido);
      if (esNombrePorDefecto && plantilla.nombreSugerido) {
        this.nombre.set(plantilla.nombreSugerido);
      }
      if (!anterior || this.color() === anterior.colorSugerido || this.color() === '#0071e3' || this.color() === '#16a34a') {
        this.color.set(plantilla.colorSugerido);
      }
    }
  }

  alCambiarNombre(valor: string): void {
    this.nombre.set(valor);
  }

  alCambiarMonto(evento: Event): void {
    this.montoTexto.set(aplicarFormatoMontoEnEvento(evento));
  }

  cambiarTipo(nuevoTipo: TipoCategoria): void {
    const tipoAnterior = this.tipo();
    this.tipo.set(nuevoTipo);
    if (tipoAnterior !== nuevoTipo) {
      const primera = PLANTILLAS_CATEGORIAS_FIJAS.find((p) => p.tipo === nuevoTipo);
      if (primera) {
        this.clasificacion.set(primera.clave);
        if (!this.esEdicion()) {
          this.color.set(primera.colorSugerido);
        }
      }
    }
  }

  guardar(): void {
    if (this.guardando()) return;
    this.intentoEnvio.set(true);

    const nombreLimpio = this.nombre().trim();
    const montoNumerico = parsearMontoInput(this.montoTexto());
    if (!nombreLimpio || montoNumerico === null || montoNumerico < 0) {
      return;
    }

    this.guardando.set(true);
    const editar = this.categoriaEditar();

    const flujo$ = editar
      ? this.servicioPresupuesto.actualizarCategoria(editar.id, {
          nombre: nombreLimpio,
          tipo: this.tipo(),
          clasificacion: this.clasificacion(),
          monto: montoNumerico,
          color: this.color(),
        })
      : this.servicioPresupuesto.agregarCategoria({
          personaId: this.personaId(),
          nombre: nombreLimpio,
          tipo: this.tipo(),
          clasificacion: this.clasificacion(),
          monto: montoNumerico,
          color: this.color(),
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
