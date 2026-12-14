import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique, OneToMany } from 'typeorm';
import { Componente } from './componente.entity';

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

// Precio de un componente en una tienda (una oferta por componente y tienda)
@Entity('ofertas')
@Unique(['componente', 'tienda'])
export class Oferta {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Componente, (c) => c.ofertas, { onDelete: 'CASCADE' })
  componente: Componente;

  @ManyToOne(() => Tienda, (t) => t.ofertas, { eager: true, onDelete: 'CASCADE' })
  tienda: Tienda;

  @Column('real')
  precio: number;

  @Column({ default: true })
  enStock: boolean;
}
