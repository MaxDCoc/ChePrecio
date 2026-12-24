// src/items/items.controller.ts
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { CurrentUserPayload } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CategoryIdDto, ProductIdDto } from '../catalog/catalog.dto';
import { ItemDto, ItemIdDto } from './items.dto';
import { ItemsService } from './items.service';

// Lo que contó la gente en total es público; lo de cada uno, solo suyo
@Controller()
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get('products/:id/experience')
  @Header('Cache-Control', 'public, max-age=600')
  findExperience(@Param() { id }: ProductIdDto) {
    return this.items.findExperience(id);
  }

  @Get('categories/:id/brands')
  @Header('Cache-Control', 'public, max-age=3600')
  findBrands(@Param() { id }: CategoryIdDto) {
    return this.items.findBrands(id);
  }
}

@Controller('me/items')
@UseGuards(JwtAuthGuard)
export class MyItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  findMine(@CurrentUser() { id }: CurrentUserPayload) {
    return this.items.findMine(id);
  }

  @Post()
  add(@CurrentUser() { id }: CurrentUserPayload, @Body() item: ItemDto) {
    return this.items.add(id, item);
  }

  @Put(':id')
  change(
    @CurrentUser() user: CurrentUserPayload,
    @Param() { id }: ItemIdDto,
    @Body() item: ItemDto,
  ) {
    return this.items.change(user.id, id, item);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: CurrentUserPayload, @Param() { id }: ItemIdDto) {
    return this.items.remove(user.id, id);
  }
}
