import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../auth/auth.module';
import type { SessionRequest } from '../auth/auth.module';
import { UpdateUserDto } from '../models/user/dto/update-user.dto';
import { UsersService } from '../services/users.service';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll(@Req() request: SessionRequest) {
    return [await this.usersService.findOne(request.profile.id)];
  }

  @Get(':id')
  findOne(
    @Req() request: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.assertOwn(request, id);
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  update(
    @Req() request: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    this.assertOwn(request, id);
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Req() request: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.assertOwn(request, id);
    return this.usersService.remove(id);
  }

  private assertOwn(request: SessionRequest, id: string) {
    if (request.profile.id !== id)
      throw new ForbiddenException('Perfil indisponível.');
  }
}
