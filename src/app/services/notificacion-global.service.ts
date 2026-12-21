import { Injectable, signal } from '@angular/core';

export type TipoNotificacion = 'exito' | 'advertencia' | 'info' | 'error';

export interface NotificacionGlobal {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje?: string;
}

@Injectable({ providedIn: 'root' })
export class NotificacionGlobalService {
  readonly notificaciones = signal<NotificacionGlobal[]>([]);

  mostrarExito(titulo: string, mensaje?: string): void {
    this.agregar('exito', titulo, mensaje, 3400);
  }

  mostrarAdvertencia(titulo: string, mensaje?: string): void {
    this.agregar('advertencia', titulo, mensaje, 3400);
  }

  mostrarInfo(titulo: string, mensaje?: string): void {
    this.agregar('info', titulo, mensaje, 3000);
  }

  mostrarError(titulo: string, mensaje?: string): void {
    this.agregar('error', titulo, mensaje, 5200);
  }

  cerrar(id: string): void {
    this.notificaciones.update((actuales) => actuales.filter((item) => item.id !== id));
  }

  private agregar(
    tipo: TipoNotificacion,
    titulo: string,
    mensaje: string | undefined,
    duracionMs: number,
  ): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nueva: NotificacionGlobal = { id, tipo, titulo, mensaje };

    this.notificaciones.update((actuales) => [...actuales.slice(-3), nueva]);

    setTimeout(() => {
      this.cerrar(id);
    }, duracionMs);
  }
}
