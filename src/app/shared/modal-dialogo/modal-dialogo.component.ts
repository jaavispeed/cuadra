import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

export type TamanoModal = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | '5xl';

@Component({
  selector: 'app-modal-dialogo',
  template: `
    <dialog
      #dialogoNativo
      [attr.aria-labelledby]="tituloId()"
      [attr.closedby]="cerrarAlClickExterno() ? 'any' : 'closerequest'"
      (close)="alCerrarNativo()"
      (pointerdown)="alPresionarPuntero($event)"
      (pointerup)="alSoltarPuntero($event)"
      class="m-auto w-[calc(100%-2rem)] rounded-[24px] border border-[#e6eaf0] dark:border-white/10 bg-white dark:bg-[#16171a] p-0 text-[#161b22] dark:text-[#f3f4f6] shadow-2xl"
      [class]="claseTamano()"
    >
      <div class="flex max-h-[88dvh] flex-col">
        <header
          class="flex items-start justify-between gap-4 border-b border-[#eef2f7] dark:border-white/8 px-6 py-5"
        >
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <ng-content select="[header-badge]" />
              <h1
                [id]="tituloId()"
                class="text-[18px] font-semibold tracking-tight text-[#161b22] dark:text-[#f3f4f6]"
              >
                {{ titulo() }}
              </h1>
            </div>
            @if (subtitulo()) {
              <p class="mt-1 text-[13px] leading-relaxed text-[#57606a] dark:text-[#a3abb5]">
                {{ subtitulo() }}
              </p>
            }
          </div>

          <button
            type="button"
            (click)="solicitarCierre()"
            aria-label="Cerrar ventana"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f5f7fa] dark:bg-white/10 text-[#57606a] dark:text-[#a3abb5] hover:bg-[#eef2f7] dark:hover:bg-white/15 hover:text-[#161b22] dark:hover:text-white active:scale-95 transition-[transform,background-color,color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1e62ec]"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div class="overflow-y-auto px-6 py-5">
          <ng-content />
        </div>

        <ng-content select="[footer]" />
      </div>
    </dialog>
  `,
})
export class ModalDialogoComponent {
  readonly abierto = input<boolean>(false);
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string>('');
  readonly tamano = input<TamanoModal>('md');
  readonly cerrarAlClickExterno = input<boolean>(true);
  readonly cerrado = output<void>();

  private readonly dialogoRef = viewChild<ElementRef<HTMLDialogElement>>('dialogoNativo');
  private presionadoFuera = false;
  readonly tituloId = computed(
    () => `modal-titulo-${this.titulo().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  );

  readonly claseTamano = computed(() => {
    switch (this.tamano()) {
      case 'sm':
        return 'max-w-sm';
      case 'md':
        return 'max-w-md';
      case 'lg':
        return 'max-w-lg';
      case 'xl':
        return 'max-w-xl';
      case '2xl':
        return 'max-w-2xl';
      case '4xl':
        return 'max-w-4xl';
      case '5xl':
        return 'max-w-5xl';
    }
  });

  constructor() {
    effect(() => {
      const elemento = this.dialogoRef()?.nativeElement;
      if (!elemento) return;

      if (this.abierto()) {
        if (!elemento.open) {
          elemento.showModal();
        }
      } else if (elemento.open) {
        elemento.close();
      }
    });
  }

  solicitarCierre(): void {
    const elemento = this.dialogoRef()?.nativeElement;
    if (elemento?.open) {
      elemento.close();
    }
  }

  alCerrarNativo(): void {
    const elemento = this.dialogoRef()?.nativeElement;
    if (elemento) {
      elemento.returnValue = '';
    }
    if (this.abierto()) {
      this.cerrado.emit();
    }
  }

  alPresionarPuntero(evento: PointerEvent): void {
    if (!this.cerrarAlClickExterno() || 'closedBy' in HTMLDialogElement.prototype) {
      this.presionadoFuera = false;
      return;
    }
    const elemento = this.dialogoRef()?.nativeElement;
    this.presionadoFuera = elemento ? this.estaFueraDelDialogo(evento, elemento) : false;
  }

  alSoltarPuntero(evento: PointerEvent): void {
    if (!this.cerrarAlClickExterno() || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const elemento = this.dialogoRef()?.nativeElement;
    if (this.presionadoFuera && elemento && this.estaFueraDelDialogo(evento, elemento)) {
      elemento.close();
    }
    this.presionadoFuera = false;
  }

  private estaFueraDelDialogo(evento: PointerEvent, elemento: HTMLDialogElement): boolean {
    const rect = elemento.getBoundingClientRect();
    return (
      evento.clientX < rect.left ||
      evento.clientX > rect.right ||
      evento.clientY < rect.top ||
      evento.clientY > rect.bottom
    );
  }
}
