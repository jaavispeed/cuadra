import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { GeminiIaService, MODELO_GEMINI_POR_DEFECTO } from '../../services/gemini-ia.service';
import { ModalDialogoComponent } from '../modal-dialogo/modal-dialogo.component';

@Component({
  selector: 'app-modal-ia',
  imports: [ModalDialogoComponent, FormsModule],
  template: `
    <app-modal-dialogo
      [abierto]="abierto()"
      titulo="Conectar IA"
      subtitulo="Configura Gemini Studio localmente en tu navegador para analizar tu presupuesto."
      tamano="md"
      (cerrado)="cerrado.emit()"
    >
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[12.5px] text-[#57606a] dark:text-[#a3abb5]">
            Prueba la conexión antes de guardar tu configuración.
          </p>
          @if (servicioGemini.tieneApiKey()) {
            <span class="shrink-0 rounded-full bg-[#e6f7ee] dark:bg-[#38b876]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#11663c] dark:text-[#4ade80]">
              Conectada
            </span>
          }
        </div>

        <div class="space-y-3">
          <div>
            <label
              for="gemini-api-key"
              class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
            >
              API Key
            </label>
            <div class="mt-1.5 flex items-center gap-2">
              <input
                id="gemini-api-key"
                [type]="mostrarApiKey() ? 'text' : 'password'"
                [ngModel]="apiKeyIa()"
                (ngModelChange)="alCambiarApiKey($event)"
                [disabled]="servicioGemini.probandoConexion()"
                autocomplete="off"
                placeholder="AIza..."
                class="min-h-[38px] w-full rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-[#f5f7fa] dark:bg-[#1e2025] px-3 text-[13px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#8c95a0] focus:border-[#1e62ec] dark:focus:border-[#5a96ff] focus:bg-white dark:focus:bg-[#16171a] focus:outline-none disabled:opacity-60 transition-[border-color,background-color] duration-150"
              />
              <button
                type="button"
                (click)="mostrarApiKey.set(!mostrarApiKey())"
                [disabled]="servicioGemini.probandoConexion()"
                [attr.aria-label]="mostrarApiKey() ? 'Ocultar API Key' : 'Mostrar API Key'"
                class="min-h-[38px] shrink-0 rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-3 text-[12.5px] font-medium text-[#57606a] dark:text-[#a3abb5] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
              >
                {{ mostrarApiKey() ? 'Ocultar' : 'Ver' }}
              </button>
            </div>
          </div>

          <div>
            <label
              for="gemini-modelo"
              class="block text-[12.5px] font-medium text-[#161b22] dark:text-[#f3f4f6]"
            >
              Modelo
            </label>
            <input
              id="gemini-modelo"
              type="text"
              [ngModel]="modeloIa()"
              (ngModelChange)="alCambiarModelo($event)"
              [disabled]="servicioGemini.probandoConexion()"
              [placeholder]="modeloPorDefecto"
              class="mt-1.5 min-h-[38px] w-full rounded-[12px] border border-[#e6eaf0] dark:border-white/12 bg-[#f5f7fa] dark:bg-[#1e2025] px-3 text-[13px] text-[#161b22] dark:text-[#f3f4f6] placeholder:text-[#8c95a0] focus:border-[#1e62ec] dark:focus:border-[#5a96ff] focus:bg-white dark:focus:bg-[#16171a] focus:outline-none disabled:opacity-60 transition-[border-color,background-color] duration-150"
            />
          </div>

          @if (conexionProbada()) {
            <div class="flex items-center gap-2 rounded-[12px] border border-[#38b876]/25 bg-[#e6f7ee]/70 dark:bg-[#38b876]/10 px-3 py-2 text-[12px] font-medium text-[#11663c] dark:text-[#4ade80]">
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>Conexión verificada. Ya puedes guardar la configuración.</span>
            </div>
          }
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#eef2f7] dark:border-white/8 pt-4">
          <button
            type="button"
            (click)="probarConexion()"
            [disabled]="!apiKeyIa().trim() || servicioGemini.probandoConexion()"
            class="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#e6eaf0] dark:border-white/12 bg-white dark:bg-[#1e2025] px-4 text-[13px] font-medium text-[#161b22] dark:text-[#f3f4f6] hover:bg-[#f5f7fa] dark:hover:bg-white/10 active:scale-97 disabled:opacity-50 disabled:cursor-not-allowed transition-[transform,background-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            @if (servicioGemini.probandoConexion()) {
              <svg class="h-3.5 w-3.5 animate-spin text-[#1e62ec] dark:text-[#5a96ff]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
                <path class="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"></path>
              </svg>
              <span>Probando...</span>
            } @else {
              <span>Probar conexión</span>
            }
          </button>

          <button
            type="button"
            (click)="guardarConfiguracionIa()"
            [disabled]="!conexionProbada() || servicioGemini.probandoConexion()"
            class="min-h-[38px] rounded-full bg-[#1e62ec] px-4.5 text-[13px] font-semibold text-white hover:bg-[#1854d1] dark:bg-[#5a96ff] dark:text-[#0d0e10] dark:hover:bg-[#75a7ff] active:scale-97 disabled:opacity-45 disabled:cursor-not-allowed transition-[transform,background-color,opacity] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            Guardar configuración
          </button>
        </div>
      </div>
    </app-modal-dialogo>
  `,
})
export class ModalIaComponent {
  readonly abierto = input<boolean>(false);
  readonly cerrado = output<void>();

  readonly servicioGemini = inject(GeminiIaService);
  private readonly destroyRef = inject(DestroyRef);

  readonly modeloPorDefecto = MODELO_GEMINI_POR_DEFECTO;
  readonly apiKeyIa = signal<string>('');
  readonly modeloIa = signal<string>(MODELO_GEMINI_POR_DEFECTO);
  readonly mostrarApiKey = signal<boolean>(false);
  readonly conexionProbada = signal<boolean>(false);

  constructor() {
    effect(() => {
      if (this.abierto()) {
        this.apiKeyIa.set(this.servicioGemini.apiKey());
        this.modeloIa.set(this.servicioGemini.modelo());
        this.mostrarApiKey.set(false);
        this.conexionProbada.set(false);
      }
    });
  }

  alCambiarApiKey(valor: string): void {
    this.apiKeyIa.set(valor);
    this.conexionProbada.set(false);
  }

  alCambiarModelo(valor: string): void {
    this.modeloIa.set(valor);
    this.conexionProbada.set(false);
  }

  probarConexion(): void {
    if (!this.apiKeyIa().trim() || this.servicioGemini.probandoConexion()) return;

    this.servicioGemini
      .probarConexion(this.apiKeyIa(), this.modeloIa())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        tap((exito) => {
          this.conexionProbada.set(exito);
        }),
      )
      .subscribe();
  }

  guardarConfiguracionIa(): void {
    if (!this.conexionProbada() || this.servicioGemini.probandoConexion()) return;
    this.servicioGemini.guardarConfiguracion(this.apiKeyIa(), this.modeloIa());
    this.cerrado.emit();
  }
}
