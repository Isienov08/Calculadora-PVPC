/**
 * Error pensado para mostrarse tal cual al usuario final:
 * el mensaje debe ser claro y sin tecnicismos.
 */
export class ErrorUsuario extends Error {
  constructor(mensaje, { estadoHttp = 400, detalles = [] } = {}) {
    super(mensaje);
    this.name = 'ErrorUsuario';
    this.estadoHttp = estadoHttp;
    this.detalles = detalles;
  }
}
