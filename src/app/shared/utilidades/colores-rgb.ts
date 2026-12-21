function byteAHex(valor: number): string {
  const limpio = Math.max(0, Math.min(255, Math.round(valor)));
  const hex = limpio.toString(16);
  return limpio < 16 ? `0${hex}` : hex;
}

function hexARgb(hex: string): [number, number, number] {
  const limpio = hex.replace('#', '').trim();
  if (limpio.length !== 6) return [120, 120, 120];
  const valor = Number.parseInt(limpio, 16);
  if (Number.isNaN(valor)) return [120, 120, 120];
  return [(valor >> 16) & 255, (valor >> 8) & 255, valor & 255];
}

function distanciaMinimaRgb(candidato: [number, number, number], evitar: [number, number, number][]): number {
  if (evitar.length === 0) return 999;
  let minima = Number.POSITIVE_INFINITY;
  for (const ref of evitar) {
    const dist = Math.hypot(candidato[0] - ref[0], candidato[1] - ref[1], candidato[2] - ref[2]);
    if (dist < minima) minima = dist;
  }
  return minima;
}

function sortearRgbVisible(): [number, number, number] {
  for (let i = 0; i < 8; i++) {
    const r = Math.floor(Math.random() * 256);
    const g = Math.floor(Math.random() * 256);
    const b = Math.floor(Math.random() * 256);
    const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    if (luminancia >= 0.08 && luminancia <= 0.84) {
      return [r, g, b];
    }
  }

  return [
    24 + Math.floor(Math.random() * 195),
    24 + Math.floor(Math.random() * 195),
    24 + Math.floor(Math.random() * 195),
  ];
}

export function generarColorRgbAleatorio(coloresEvitar: string[] = []): string {
  const evitarRgb = coloresEvitar.map(hexARgb);
  let mejor = sortearRgbVisible();
  let mejorDistancia = distanciaMinimaRgb(mejor, evitarRgb);

  if (mejorDistancia >= 85) {
    return `#${byteAHex(mejor[0])}${byteAHex(mejor[1])}${byteAHex(mejor[2])}`;
  }

  for (let intento = 0; intento < 16; intento++) {
    const candidato = sortearRgbVisible();
    const dist = distanciaMinimaRgb(candidato, evitarRgb);
    if (dist > mejorDistancia) {
      mejor = candidato;
      mejorDistancia = dist;
    }
    if (dist >= 85) {
      break;
    }
  }

  return `#${byteAHex(mejor[0])}${byteAHex(mejor[1])}${byteAHex(mejor[2])}`;
}
