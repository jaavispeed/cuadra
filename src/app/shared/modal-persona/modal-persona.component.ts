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
import { PerfilRiesgoPersona, PersonaPresupuesto } from '../../models/presupuesto.model';
import { PresupuestoService } from '../../services/presupuesto.service';
import { ModalDialogoComponent } from '../modal-dialogo/modal-dialogo.component';

@Component({
  selector: 'app-modal-persona',
  imports: [ModalDialogoComponent, FormsModule],
  template: `
    <app-modal-dialogo
      [abierto]="abierto()"
      [titulo]="esEdicion() ? 'Editar persona' : 'Nueva persona'"
      [subtitulo]="
        esEdicion()
          ? 'Actualiza los datos o elimina este perfil del presupuesto.'
          : 'Cada persona administra su propia billetera mensual, categorías y ahorros.'
      "
      tamano="sm"
      (cerrado)="cerrar()"
    >
      <form id="formulario-persona" (ngSubmit)="guardar()" novalidate class="space-y-4">
        <div>
          <label
            for="persona-nombre"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Nombre <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <input
            id="persona-nombre"
            name="nombre"
            type="text"
            required
            autofocus
            maxlength="40"
            [ngModel]="nombre()"
            (ngModelChange)="nombre.set($event)"
            (blur)="tocado.set(true)"
            placeholder="Ej. Personal, Pareja, Hogar"
            [attr.aria-invalid]="mostrarError() ? 'true' : null"
            [attr.aria-describedby]="mostrarError() ? 'error-persona-nombre' : null"
            class="mt-2 min-h-[44px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          />
          @if (mostrarError()) {
            <p id="error-persona-nombre" class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa un nombre válido.
            </p>
          }
        </div>

        <div>
          <label
            for="persona-edad"
            class="block text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
          >
            Edad (años) <span class="text-[#c4242a]" aria-hidden="true">*</span>
          </label>
          <input
            id="persona-edad"
            name="edad"
            type="number"
            required
            min="1"
            max="120"
            step="1"
            inputmode="numeric"
            [ngModel]="edadTexto()"
            (ngModelChange)="edadTexto.set($event)"
            (blur)="tocadoEdad.set(true)"
            placeholder="Ej. 28"
            [attr.aria-invalid]="mostrarErrorEdad() ? 'true' : null"
            [attr.aria-describedby]="mostrarErrorEdad() ? 'error-persona-edad' : null"
            class="cifras-tabulares mt-2 min-h-[44px] w-full rounded-[14px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3.5 text-[16px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          />
          @if (mostrarErrorEdad()) {
            <p id="error-persona-edad" class="mt-1.5 text-[12.5px] text-[#c4242a] dark:text-[#fca5a5]">
              Ingresa una edad válida entre 1 y 120 años.
            </p>
          }
        </div>

        <details
          [open]="tieneContextoInicial()"
          class="rounded-[14px] border border-[#e6eaf0] dark:border-white/10 bg-[#f8fafc] dark:bg-[#1a1c21] px-3.5 py-2.5"
        >
          <summary class="cursor-pointer select-none text-[13px] font-medium text-[#1e62ec] dark:text-[#7fb1ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]">
            Contexto para análisis con IA (opcional)
          </summary>

          <div class="mt-3 space-y-3 border-t border-[#eef2f7] dark:border-white/8 pt-3">
            <div>
              <label
                for="persona-vivienda"
                class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
              >
                Situación de vivienda
              </label>
              <select
                id="persona-vivienda"
                name="situacionVivienda"
                [ngModel]="situacionVivienda()"
                (ngModelChange)="situacionVivienda.set($event)"
                class="mt-1.5 min-h-[38px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                <option value="">Sin especificar</option>
                @for (opcion of opcionesVivienda; track opcion) {
                  <option [value]="opcion">{{ opcion }}</option>
                }
              </select>
            </div>

            <div>
              <label
                for="persona-objetivo"
                class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
              >
                Objetivo principal
              </label>
              <select
                id="persona-objetivo"
                name="objetivoPrincipal"
                [ngModel]="objetivoPrincipal()"
                (ngModelChange)="objetivoPrincipal.set($event)"
                class="mt-1.5 min-h-[38px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                <option value="">Sin especificar</option>
                @for (opcion of opcionesObjetivo; track opcion) {
                  <option [value]="opcion">{{ opcion }}</option>
                }
              </select>
            </div>

            <div>
              <label
                for="persona-riesgo"
                class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
              >
                Perfil de riesgo al invertir
              </label>
              <select
                id="persona-riesgo"
                name="perfilRiesgo"
                [ngModel]="perfilRiesgo()"
                (ngModelChange)="perfilRiesgo.set($event)"
                class="mt-1.5 min-h-[38px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                <option value="">Sin especificar</option>
                <option value="conservador">Conservador (prefiero seguridad)</option>
                <option value="moderado">Moderado (equilibrio)</option>
                <option value="arriesgado">Arriesgado (busco mayor retorno)</option>
              </select>
            </div>

            <div>
              <label
                for="persona-contexto"
                class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
              >
                Nota adicional
              </label>
              <input
                id="persona-contexto"
                name="contextoPersonal"
                type="text"
                maxlength="200"
                [ngModel]="contextoPersonal()"
                (ngModelChange)="contextoPersonal.set($event)"
                placeholder="Ej. Planeo independizarme el próximo año"
                class="mt-1.5 min-h-[38px] w-full rounded-[12px] border border-[#d3d9e2] dark:border-white/15 bg-white dark:bg-[#1e2025] px-3 text-[13.5px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#656d76] dark:placeholder:text-[#8c95a0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              />
            </div>
          </div>
        </details>

        @if (esEdicion() && puedeEliminar()) {
          <div class="border-t border-[#eef2f7] dark:border-white/8 pt-4">
            @if (!confirmandoEliminar()) {
              <button
                type="button"
                (click)="confirmandoEliminar.set(true)"
                class="text-[13px] font-medium text-[#c4242a] dark:text-[#fca5a5] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                Eliminar perfil de {{ personaEditar()?.nombre }}
              </button>
            } @else {
              <div class="rounded-[14px] border border-[#c4242a]/20 bg-[#ffedea] dark:bg-[#e5566f]/15 p-3.5">
                <p class="text-[12.5px] leading-relaxed text-[#9e1c22] dark:text-[#fca5a5]">
                  Se eliminarán sus categorías, cuentas y proyecciones asociadas.
                </p>
                <div class="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    (click)="eliminar()"
                    [disabled]="procesando()"
                    class="min-h-[34px] rounded-full bg-[#c4242a] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#a61b20] active:scale-97 disabled:opacity-50"
                  >
                    Confirmar eliminación
                  </button>
                  <button
                    type="button"
                    (click)="confirmandoEliminar.set(false)"
                    class="min-h-[34px] rounded-full px-3 text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </form>

      <div
        footer
        class="flex items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 px-6 py-4"
      >
        <button
          type="button"
          (click)="cerrar()"
          [disabled]="procesando()"
          class="min-h-[40px] rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13.5px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          Cancelar
        </button>

        <button
          type="submit"
          form="formulario-persona"
          [disabled]="procesando()"
          class="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#1e62ec] px-5 text-[13.5px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
        >
          @if (procesando()) {
            <span class="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
            <span>Guardando...</span>
          } @else {
            <span>{{ esEdicion() ? 'Guardar' : 'Agregar' }}</span>
          }
        </button>
      </div>
    </app-modal-dialogo>
  `,
})
export class ModalPersonaComponent {
  readonly abierto = input<boolean>(false);
  readonly personaEditar = input<PersonaPresupuesto | null>(null);
  readonly cerrado = output<void>();

  private readonly servicioPresupuesto = inject(PresupuestoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly nombre = signal<string>('');
  readonly edadTexto = signal<string | number>('');
  readonly situacionVivienda = signal<string>('');
  readonly objetivoPrincipal = signal<string>('');
  readonly perfilRiesgo = signal<PerfilRiesgoPersona | ''>('');
  readonly contextoPersonal = signal<string>('');
  readonly tocado = signal<boolean>(false);
  readonly tocadoEdad = signal<boolean>(false);
  readonly intentoEnvio = signal<boolean>(false);
  readonly procesando = signal<boolean>(false);
  readonly confirmandoEliminar = signal<boolean>(false);

  readonly opcionesVivienda = [
    'Vivo con familia / sin arriendo',
    'Arriendo solo/a',
    'Arriendo compartido / pareja',
    'Casa propia / hipoteca',
  ];

  readonly opcionesObjetivo = [
    'Armar o mantener fondo de emergencia',
    'Juntar para pie de vivienda',
    'Invertir y hacer crecer patrimonio',
    'Viaje, estudio o meta a corto plazo',
    'Ordenar gastos y salir de deudas',
  ];

  readonly tieneContextoInicial = computed(() => {
    const editar = this.personaEditar();
    if (!editar) return false;
    return Boolean(
      editar.situacionVivienda ||
        editar.objetivoPrincipal ||
        editar.perfilRiesgo ||
        editar.contextoPersonal,
    );
  });

  readonly esEdicion = computed(() => this.personaEditar() !== null);
  readonly puedeEliminar = computed(() => this.servicioPresupuesto.personas().length >= 1);
  readonly edadNumerica = computed<number | null>(() => {
    const bruto = this.edadTexto().toString().trim();
    if (!bruto) return null;
    const numero = Number(bruto);
    if (!Number.isFinite(numero)) return null;
    const redondeada = Math.round(numero);
    return redondeada >= 1 && redondeada <= 120 ? redondeada : null;
  });
  readonly mostrarError = computed(
    () => (this.tocado() || this.intentoEnvio()) && !this.nombre().trim(),
  );
  readonly mostrarErrorEdad = computed(
    () => (this.tocadoEdad() || this.intentoEnvio()) && this.edadNumerica() === null,
  );

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      const editar = this.personaEditar();
      this.tocado.set(false);
      this.tocadoEdad.set(false);
      this.intentoEnvio.set(false);
      this.confirmandoEliminar.set(false);
      this.nombre.set(editar ? editar.nombre : '');
      this.edadTexto.set(editar?.edad !== undefined ? String(editar.edad) : '');
      this.situacionVivienda.set(editar?.situacionVivienda ?? '');
      this.objetivoPrincipal.set(editar?.objetivoPrincipal ?? '');
      this.perfilRiesgo.set(editar?.perfilRiesgo ?? '');
      this.contextoPersonal.set(editar?.contextoPersonal ?? '');
    });
  }

  guardar(): void {
    if (this.procesando()) return;
    this.intentoEnvio.set(true);

    const limpio = this.nombre().trim();
    const edad = this.edadNumerica();
    if (!limpio || edad === null) return;

    this.procesando.set(true);
    const editar = this.personaEditar();
    const contexto = {
      situacionVivienda: this.situacionVivienda() || undefined,
      objetivoPrincipal: this.objetivoPrincipal() || undefined,
      perfilRiesgo: this.perfilRiesgo() || undefined,
      contextoPersonal: this.contextoPersonal().trim() || undefined,
    };

    const flujo$ = editar
      ? this.servicioPresupuesto.actualizarPersona(editar.id, { nombre: limpio, edad, ...contexto })
      : this.servicioPresupuesto.agregarPersona(limpio, edad, contexto);

    flujo$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.cerrar();
          }
        }),
        finalize(() => this.procesando.set(false)),
      )
      .subscribe();
  }

  eliminar(): void {
    const editar = this.personaEditar();
    if (!editar || this.procesando()) return;

    this.procesando.set(true);
    this.servicioPresupuesto
      .eliminarPersona(editar.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          if (exito) {
            this.cerrar();
          }
        }),
        finalize(() => this.procesando.set(false)),
      )
      .subscribe();
  }

  cerrar(): void {
    this.cerrado.emit();
  }
}
