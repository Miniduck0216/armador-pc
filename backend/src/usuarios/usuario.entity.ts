import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Solo hay dos roles: el administrador entra al panel; el usuario arma y guarda sus PC
export const ROLES = ['admin', 'usuario'] as const;
export type Rol = (typeof ROLES)[number];

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  nombre: string;

  @Column({ unique: true })
  correo: string;

  // Nunca se guarda la contraseña en texto plano, solo su resumen con bcrypt
  @Column({ select: false })
  contrasenaHash: string;

  // Admite vacío para que las cuentas antiguas sin rol no detengan el arranque (la semilla les pone "usuario")
  @Column({ type: 'varchar', nullable: true, default: 'usuario' })
  rol: Rol;

  @Column({ default: true })
  activo: boolean;

  @CreateDateColumn()
  fechaRegistro: Date;

  @Column({ type: 'datetime', nullable: true })
  ultimoIngreso: Date;
}
