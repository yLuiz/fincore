import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { DATA_SOURCE } from '../db/db.provider';
import { PostgresErrorCode } from '../db/postgres-error-codes';
import { CreateUserDto } from '../models/user/dto/create-user.dto';
import { UpdateUserDto } from '../models/user/dto/update-user.dto';
import { User } from '../models/user/user.entity';

@Injectable()
export class UsersService {
  private readonly repository: Repository<User>;

  constructor(@Inject(DATA_SOURCE) dataSource: DataSource) {
    this.repository = dataSource.getRepository(User);
  }

  async create(dto: CreateUserDto): Promise<User> {
    const user = this.repository.create(dto);
    return this.save(user);
  }

  findAll(): Promise<User[]> {
    return this.repository.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.repository.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    if (dto.email) dto.email = dto.email.trim().toLowerCase();
    this.repository.merge(user, dto);
    return this.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    try {
      await this.repository.remove(user);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23503'
      ) {
        throw new ConflictException('O perfil possui histórico financeiro.');
      }
      throw error;
    }
  }

  private async save(user: User): Promise<User> {
    try {
      return await this.repository.save(user);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code ===
          PostgresErrorCode.UniqueViolation
      ) {
        throw new ConflictException(`Email ${user.email} is already in use`);
      }
      throw error;
    }
  }
}
