import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthRepository } from './auth.repository';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private repo: AuthRepository,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.repo.findUserByEmail(dto.email);
    if (existing) throw new ConflictException('Email already exists');

    const hashed = await bcrypt.hash(dto.password, 10);

    const user = await this.repo.createUser({
      name: dto.name,
      email: dto.email,
      password: hashed,
    });

    return this.generateTokens(user.id, user.email);
  }

  async login(dto: LoginDto) {
    const user = await this.repo.findUserByEmail(dto.email);
    if (!user) throw new UnauthorizedException();

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException();

    return this.generateTokens(user.id, user.email);
  }

  async refresh(refreshToken: string) {
    const payload = this.jwt.verify(refreshToken, {
      secret: process.env.JWT_REFRESH_SECRET,
    });

    const storedToken = await this.repo.findRefreshToken(refreshToken);
    if (!storedToken) throw new UnauthorizedException();

    await this.repo.revokeRefreshToken(storedToken.id);

    return this.generateTokens(payload.sub, payload.email);
  }

  async logout(refreshToken: string) {
    const storedToken = await this.repo.findRefreshToken(refreshToken);
    if (!storedToken) throw new UnauthorizedException();

    await this.repo.revokeRefreshToken(storedToken.id);

    return { message: 'Logged out successfully' };
  }

  private async generateTokens(userId: string, email: string) {
  const payload = { sub: userId, email };

  const accessToken = this.jwt.sign(payload, {
    secret: this.config.get<string>('JWT_SECRET')!,
    expiresIn: Number(this.config.get<string>('ACCESS_TOKEN_EXPIRES')),
  });

  const refreshToken = this.jwt.sign(payload, {
    secret: this.config.get<string>('JWT_REFRESH_SECRET')!,
    expiresIn: Number(this.config.get<string>('ACCESS_TOKEN_EXPIRES')),
  });

  await this.repo.saveRefreshToken({
    token: refreshToken,
    userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return { accessToken, refreshToken };
 }
}
