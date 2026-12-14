import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Rol, Usuario } from './usuario.entity';

@Injectable()
export class UsuariosService {
  constructor(@InjectRepository(Usuario) private readonly repo: Repository<Usuario>) {}

  async crear(nombre: string, correo: string, contrasena: string, rol: Rol = 'usuario') {
    correo = correo.trim().toLowerCase();
    if (await this.repo.exist({ where: { correo } })) {
      throw new ConflictException('Ya existe una cuenta con ese correo');
    }
    const contrasenaHash = await bcrypt.hash(contrasena, 10);
    return this.repo.save(this.repo.create({ nombre: nombre.trim(), correo, contrasenaHash, rol }));
  }

  // Devuelve el usuario solo si el correo y la contraseña coinciden
  async verificarCredenciales(correo: string, contrasena: string): Promise<Usuario | null> {
    const usuario = await this.repo
      .createQueryBuilder('u')
      .addSelect('u.contrasenaHash')
      .where('u.correo = :correo', { correo: correo.trim().toLowerCase() })
      .getOne();
    if (!usuario || !usuario.activo) return null;
    if (!(await bcrypt.compare(contrasena, usuario.contrasenaHash))) return null;
    await this.repo.update(usuario.id, { ultimoIngreso: new Date() });
    return this.buscarPorId(usuario.id);
  }

  buscarPorId(id: number) {
    return this.repo.findOne({ where: { id } });
  }

  buscarPorCorreo(correo: string) {
    return this.repo.findOne({ where: { correo } });
  }

  listar() {
    return this.repo.find({ order: { fechaRegistro: 'DESC' } });
  }

  existe(correo: string) {
    return this.repo.exist({ where: { correo } });
  }

  async cambiar(id: number, cambios: { rol?: Rol; activo?: boolean }) {
    await this.repo.update(id, cambios);
  }
}
