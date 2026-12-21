import { Pipe, PipeTransform, inject } from '@angular/core';
import { PresupuestoService } from '../../services/presupuesto.service';

@Pipe({
  name: 'formatoMoneda',
  pure: false,
})
export class FormatoMonedaPipe implements PipeTransform {
  private readonly servicioPresupuesto = inject(PresupuestoService);

  transform(valor: number | null | undefined, mostrarSigno = false): string {
    return this.servicioPresupuesto.formatearMonto(valor ?? 0, mostrarSigno);
  }
}
