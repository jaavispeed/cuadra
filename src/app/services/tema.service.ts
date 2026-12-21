import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type PreferenciaTema = 'sistema' | 'claro' | 'oscuro';

const CLAVE_TEMA_STORAGE = 'cuadra-esquema-color';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly documento = inject(DOCUMENT);
  private readonly mediaOscuro =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  private readonly sistemaEsOscuro = signal<boolean>(this.mediaOscuro?.matches ?? false);
  readonly preferencia = signal<PreferenciaTema>(this.leerPreferenciaGuardada());

  readonly esOscuro = computed<boolean>(() => {
    const actual = this.preferencia();
    if (actual === 'oscuro') return true;
    if (actual === 'claro') return false;
    return this.sistemaEsOscuro();
  });

  constructor() {
    this.aplicarEnDocumento(this.preferencia());

    if (this.mediaOscuro) {
      this.mediaOscuro.addEventListener('change', (evento) => {
        this.sistemaEsOscuro.set(evento.matches);
        if (this.preferencia() === 'sistema') {
          this.aplicarEnDocumento('sistema');
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (evento) => {
        if (evento.key === CLAVE_TEMA_STORAGE) {
          const nueva = this.leerPreferenciaGuardada();
          this.preferencia.set(nueva);
          this.aplicarEnDocumento(nueva);
        }
      });
    }
  }

  establecerPreferencia(preferencia: PreferenciaTema): void {
    this.preferencia.set(preferencia);
    try {
      if (preferencia === 'sistema') {
        localStorage.removeItem(CLAVE_TEMA_STORAGE);
      } else {
        localStorage.setItem(CLAVE_TEMA_STORAGE, preferencia === 'oscuro' ? 'dark' : 'light');
      }
    } catch {
      // Continuar aplicando visualmente aunque el almacenamiento esté restringido
    }
    this.aplicarEnDocumento(preferencia);
  }

  alternarRapido(): void {
    const actualmenteOscuro = this.esOscuro();
    const objetivoEsOscuro = !actualmenteOscuro;
    const coincideConSistema = objetivoEsOscuro === this.sistemaEsOscuro();

    if (coincideConSistema) {
      this.establecerPreferencia('sistema');
    } else {
      this.establecerPreferencia(objetivoEsOscuro ? 'oscuro' : 'claro');
    }
  }

  private leerPreferenciaGuardada(): PreferenciaTema {
    try {
      const guardado = localStorage.getItem(CLAVE_TEMA_STORAGE);
      if (guardado === 'dark') return 'oscuro';
      if (guardado === 'light') return 'claro';
    } catch {
      return 'sistema';
    }
    return 'sistema';
  }

  private aplicarEnDocumento(preferencia: PreferenciaTema): void {
    const raiz = this.documento.documentElement;
    const meta = this.documento.querySelector('meta[name="color-scheme"]');
    const oscuro =
      preferencia === 'oscuro' || (preferencia === 'sistema' && this.sistemaEsOscuro());

    if (meta) {
      meta.setAttribute(
        'content',
        preferencia === 'sistema' ? 'light dark' : preferencia === 'oscuro' ? 'dark' : 'light',
      );
    }

    raiz.classList.toggle('dark', oscuro);
    if (preferencia === 'sistema') {
      delete raiz.dataset['theme'];
    } else {
      raiz.dataset['theme'] = preferencia === 'oscuro' ? 'dark' : 'light';
    }
  }
}
