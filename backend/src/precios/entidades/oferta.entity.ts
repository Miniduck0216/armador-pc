import { Column, Entity, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Componente } from '../../componentes/componente.entity';
import { Tienda } from './tienda.entity';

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
