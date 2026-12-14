import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Oferta } from './oferta.entity';

// Tienda donde se vende un componente (tiendas de demostración)
@Entity('tiendas')
export class Tienda {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  nombre: string;

  @Column()
  sitioWeb: string;

  // Color de la marca para distinguir la tienda en la interfaz
  @Column({ default: '#4cc3ff' })
  color: string;

  @OneToMany(() => Oferta, (o) => o.tienda)
  ofertas: Oferta[];
}
