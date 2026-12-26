import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
  HttpException,
} from '@nestjs/common';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import { DATA_SOURCE } from '../db/db.provider';
import { verifyPassword } from './password';

type Profile = { id: string; name: string; email: string };
export type SessionRequest = Request & { profile: Profile; tokenHash: string };

class LoginDto {
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

function digest(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const match = /^Bearer ([a-f0-9]{64})$/i.exec(
      request.headers.authorization ?? '',
    );
    if (!match) throw new UnauthorizedException('Entre para continuar.');

    const tokenHash = digest(match[1]);
    const [profile] = await this.db.query<Profile[]>(
      `SELECT u.id, u.name, u.email FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [tokenHash],
    );
    if (!profile)
      throw new UnauthorizedException('A sessão expirou. Entre novamente.');
    request.profile = profile;
    request.tokenHash = tokenHash;
    return true;
  }
}

@Controller('auth')
class AuthController {
  private readonly attempts = new Map<
    string,
    { count: number; reset: number }
  >();

  constructor(@Inject(DATA_SOURCE) private readonly db: DataSource) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    this.recordAttempt(request.ip ?? 'local');
    const [user] = await this.db.query<(Profile & { passwordHash: string })[]>(
      `SELECT id, name, email, password_hash AS "passwordHash"
       FROM users WHERE lower(email) = $1 AND password_hash IS NOT NULL`,
      [dto.email.toLowerCase()],
    );
    if (!(await verifyPassword(dto.password, user?.passwordHash)) || !user) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const token = randomBytes(32).toString('hex');
    await this.db.transaction(async (db) => {
      await db.query(
        'DELETE FROM user_sessions WHERE user_id = $1 AND expires_at <= now()',
        [user.id],
      );
      await db.query(
        `INSERT INTO user_sessions(token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + interval '7 days')`,
        [digest(token), user.id],
      );
    });
    return {
      token,
      profile: { id: user.id, name: user.name, email: user.email },
    };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@Req() request: SessionRequest) {
    return request.profile;
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logout(@Req() request: SessionRequest) {
    await this.db.query('DELETE FROM user_sessions WHERE token_hash = $1', [
      request.tokenHash,
    ]);
  }

  private recordAttempt(address: string): void {
    const now = Date.now();
    for (const [key, attempt] of this.attempts) {
      if (attempt.reset <= now) this.attempts.delete(key);
    }
    const current = this.attempts.get(address) ?? {
      count: 0,
      reset: now + 15 * 60_000,
    };
    if (
      current.count >= 12 ||
      (!this.attempts.has(address) && this.attempts.size >= 10_000)
    ) {
      throw new HttpException(
        'Muitas tentativas. Tente novamente em alguns minutos.',
        429,
      );
    }
    current.count++;
    this.attempts.set(address, current);
  }
}

@Module({
  controllers: [AuthController],
  providers: [SessionGuard],
  exports: [SessionGuard],
})
export class AuthModule {}
