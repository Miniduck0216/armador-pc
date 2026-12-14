import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Componente } from '../componentes/componente.entity';
import { Usuario } from '../usuarios/usuario.entity';

// Tipos de problema que puede reportar un usuario (los mismos valida el DTO)
export const TIPOS_INCIDENTE = {
  falla: 'Dejó de funcionar',
  inestabilidad: 'Reinicios o pantallazos',
  sobrecalentamiento: 'Se calienta demasiado',
  rendimiento: 'Rinde menos de lo esperado',
  ruido: 'Hace mucho ruido',
} as const;

// Incidente: lo que un usuario cuenta que le pasó con un componente al usarlo junto
// con otro (por ejemplo, una fuente que se apagaba con cierta tarjeta gráfica) y por
// cuál pieza recomienda cambiarlo. Un usuario tiene un incidente por componente
// (si vuelve a reportar, se actualiza el suyo).
@Entity('incidentes')
@Unique(['usuario', 'componente'])
export class Incidente {
  @PrimaryGeneratedColumn()
  id: number;

  // Quién lo reporta
  @ManyToOne(() => Usuario, { eager: true, onDelete: 'CASCADE' })
  usuario: Usuario;

  // Componente que tuvo el problema (columna componenteId)
  @ManyToOne(() => Componente, { eager: true, onDelete: 'CASCADE' })
  componente: Componente;

  // Con qué otro componente pasó (columna conComponenteId, puede no tener)
  @ManyToOne(() => Componente, { eager: true, nullable: true, onDelete: 'SET NULL' })
  conComponente: Componente | null;

  @Column()
  tipo: string;

  // Qué pasó, con sus palabras
  @Column({ length: 300 })
  descripcion: string;

  // Pieza por la que recomienda cambiarlo (columna recomendadoId, puede no tener)
  @ManyToOne(() => Componente, { eager: true, nullable: true, onDelete: 'SET NULL' })
  recomendado: Componente | null;

  // El técnico lo marca resuelto cuando ya no aplica (por ejemplo, el fabricante lo corrigió)
  @Column({ default: false })
  resuelto: boolean;

  @CreateDateColumn()
  fecha: Date;
}
