// Estado local del visitante: el PC que está armando.
// Se guarda en el navegador (no requiere cuenta). Guardar un armado en la cuenta usa la API.
import { guardarLocal, leerLocal } from './util.js';

const CLAVE_PC = 'armadorpc.miPc';

// ---- Mi PC: { CPU: 90, GPU: 31, ... } (una pieza por categoría) ----
export const leerPc = () => leerLocal(CLAVE_PC, {});
export const guardarPc = (pc) => {
  guardarLocal(CLAVE_PC, pc);
  window.dispatchEvent(new CustomEvent('mipc'));
};
export function ponerEnPc(categoria, id) {
  const pc = leerPc();
  pc[categoria] = Number(id);
  guardarPc(pc);
}
export function quitarDePc(categoria) {
  const pc = leerPc();
  delete pc[categoria];
  guardarPc(pc);
}
export const idsPc = (pc = leerPc()) => Object.values(pc).map(Number).filter(Boolean);
