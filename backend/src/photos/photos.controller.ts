// src/photos/photos.controller.ts
import {
  BadRequestException,
  Controller,
  Header,
  HttpCode,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { CurrentUserPayload } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlaceDto } from '../catalog/catalog.dto';
import { PhotosService } from './photos.service';

// La app la achica antes de mandarla: pesa menos de un mega
const MAX_BYTES = 4 * 1024 * 1024;

@Controller('products/photo')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  // ¿Qué producto es este? Con cuenta, porque cada foto cuesta plata
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }),
  )
  findProduct(
    @CurrentUser() { id }: CurrentUserPayload,
    @Query() place: PlaceDto,
    @UploadedFile() photo?: { buffer: Buffer },
  ) {
    if (!photo) throw new BadRequestException('Falta la foto');
    return this.photos.findProduct(id, photo.buffer, place);
  }
}
