const FORMATEADOR_MILES_CL = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatearMontoInputDesdeNumero(valor: number): string {
  if (!Number.isFinite(valor) || valor < 0) return '';
  return FORMATEADOR_MILES_CL.format(Math.round(valor));
}

export function parsearMontoInput(textoFormateado: string): number | null {
  const digitos = textoFormateado.replace(/\D/g, '');
  if (!digitos) return null;
  const numero = Number(digitos);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

export function aplicarFormatoMontoEnEvento(evento: Event): string {
  const inputEl = evento.target as HTMLInputElement | null;
  if (!inputEl) return '';

  const valorCrudo = inputEl.value;
  const cursorOriginal = inputEl.selectionStart ?? valorCrudo.length;
  const digitosAntes = valorCrudo.slice(0, cursorOriginal).replace(/\D/g, '').length;

  const digitos = valorCrudo.replace(/\D/g, '').slice(0, 12);
  const formateado = digitos ? FORMATEADOR_MILES_CL.format(Number(digitos)) : '';

  if (inputEl.value !== formateado) {
    inputEl.value = formateado;
  }

  let contados = 0;
  let nuevaPosicion = formateado.length;
  if (digitosAntes === 0) {
    nuevaPosicion = 0;
  } else {
    for (let i = 0; i < formateado.length; i++) {
      if (/\d/.test(formateado[i])) {
        contados++;
        if (contados === digitosAntes) {
          nuevaPosicion = i + 1;
          break;
        }
      }
    }
  }

  if (typeof inputEl.setSelectionRange === 'function') {
    inputEl.setSelectionRange(nuevaPosicion, nuevaPosicion);
  }

  return formateado;
}
