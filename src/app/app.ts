import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AnalisisIaComponent } from './features/analisis-ia/analisis-ia.component';
import { CategoriasPresupuestoComponent } from './features/categorias/categorias-presupuesto.component';
import { DashboardPresupuestoComponent } from './features/dashboard/dashboard-presupuesto.component';
import { ResumenMensualComponent } from './features/resumen/resumen-mensual.component';
import { PersonaPresupuesto, ResumenPersona } from './models/presupuesto.model';
import { PresupuestoService } from './services/presupuesto.service';
import { TemaService } from './services/tema.service';
import { ModalAjustesComponent } from './shared/modal-ajustes/modal-ajustes.component';
import { ModalIaComponent } from './shared/modal-ia/modal-ia.component';
import { ModalPersonaComponent } from './shared/modal-persona/modal-persona.component';
import { NotificacionGlobalComponent } from './shared/notificacion-global/notificacion-global.component';
import { FormatoMonedaPipe } from './shared/pipes/formato-moneda.pipe';

type VistaActiva = 'dashboard' | 'categorias' | 'resumen' | 'analisis-ia';

@Component({
  selector: 'app-root',
  imports: [
    DashboardPresupuestoComponent,
    CategoriasPresupuestoComponent,
    ResumenMensualComponent,
    AnalisisIaComponent,
    NotificacionGlobalComponent,
    ModalPersonaComponent,
    ModalAjustesComponent,
    ModalIaComponent,
    FormatoMonedaPipe,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly servicioPresupuesto = inject(PresupuestoService);
  readonly servicioTema = inject(TemaService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly botonPerfilesRef = viewChild<ElementRef<HTMLButtonElement>>('botonPerfiles');
  private readonly menuPerfilesRef = viewChild<ElementRef<HTMLElement>>('menuPerfiles');

  readonly vistaActiva = signal<VistaActiva>('dashboard');
  readonly modalPersonaAbierto = signal<boolean>(false);
  readonly personaEnEdicion = signal<PersonaPresupuesto | null>(null);
  readonly modalAjustesAbierto = signal<boolean>(false);
  readonly modalIaAbierto = signal<boolean>(false);
  readonly posicionMenuPerfiles = signal<{ top: number; left: number }>({ top: 0, left: 0 });

  readonly pestanas: { id: VistaActiva; etiqueta: string }[] = [
    { id: 'dashboard', etiqueta: 'Dashboard' },
    { id: 'categorias', etiqueta: 'Categorías' },
    { id: 'resumen', etiqueta: 'Resumen' },
    { id: 'analisis-ia', etiqueta: 'Análisis IA' },
  ];

  posicionarMenuPerfiles(): void {
    const boton = this.botonPerfilesRef()?.nativeElement;
    if (!boton || typeof window === 'undefined') return;
    const rect = boton.getBoundingClientRect();
    const anchoMenu = Math.min(336, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.right - anchoMenu, window.innerWidth - anchoMenu - 16));
    this.posicionMenuPerfiles.set({
      top: rect.bottom + 8,
      left,
    });
  }

  private cerrarMenuPerfiles(): void {
    const menu = this.menuPerfilesRef()?.nativeElement as (HTMLElement & { hidePopover?: () => void }) | undefined;
    if (menu && typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) {
      menu.hidePopover();
    }
  }

  seleccionarPersona(personaId: string): void {
    this.cerrarMenuPerfiles();
    this.servicioPresupuesto
      .seleccionarPersona(personaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  abrirNuevaPersona(): void {
    this.cerrarMenuPerfiles();
    this.personaEnEdicion.set(null);
    this.modalPersonaAbierto.set(true);
  }

  editarPersona(persona: PersonaPresupuesto): void {
    this.cerrarMenuPerfiles();
    this.personaEnEdicion.set(persona);
    this.modalPersonaAbierto.set(true);
  }

  cerrarModalPersona(): void {
    this.modalPersonaAbierto.set(false);
    this.personaEnEdicion.set(null);
  }

  obtenerBarrasMiniBilletera(res: ResumenPersona): {
    gastos: number;
    ahorro: number;
    libre: number;
  } {
    if (res.totalSumas <= 0) {
      return { gastos: res.totalRestas > 0 ? 100 : 0, ahorro: 0, libre: 0 };
    }
    const gastos = Math.min(100, Math.max(0, res.porcentajeGastosReales));
    const ahorro = Math.min(100 - gastos, Math.max(0, res.porcentajeAhorro));
    const libre = res.saldoDisponible >= 0 ? Math.max(0, 100 - gastos - ahorro) : 0;
    return { gastos, ahorro, libre };
  }
}
