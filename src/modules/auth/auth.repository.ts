import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private prisma: PrismaService) {}

  findUserByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  createUser(data: any) {
    return this.prisma.user.create({ data });
  }

  saveRefreshToken(data: any) {
    return this.prisma.refreshToken.create({ data });
  }

  findRefreshToken(token: string) {
    return this.prisma.refreshToken.findFirst({
      where: { token, revoked: false },
    });
  }

  revokeRefreshToken(id: string) {
    return this.prisma.refreshToken.update({
      where: { id },
      data: { revoked: true },
    });
  }
}
