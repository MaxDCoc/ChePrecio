// src/account/account.controller.ts
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { CurrentUserPayload } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AppConfigService } from '../config/app.config';
import { SettingsDto } from './account.dto';
import { AccountService } from './account.service';
import type { PublicConfig } from './account.types';

const PRIVATE = ['Cache-Control', 'private, no-store'] as const;

@Controller()
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly config: AppConfigService,
  ) {}

  @Get('config')
  @Header('Cache-Control', 'public, max-age=3600')
  findConfig(): PublicConfig {
    return {
      authUrl: `${this.config.supabaseUrl}/auth/v1`,
      authKey: this.config.supabaseAnonKey,
      hasPhotos: this.config.claudeApiKey !== '',
    };
  }

  @Get('me/settings')
  @UseGuards(JwtAuthGuard)
  @Header(...PRIVATE)
  findSettings(@CurrentUser() { id }: CurrentUserPayload) {
    return this.account.findSettings(id);
  }

  @Patch('me/settings')
  @UseGuards(JwtAuthGuard)
  @Header(...PRIVATE)
  saveSettings(
    @CurrentUser() { id }: CurrentUserPayload,
    @Body() changes: SettingsDto,
  ) {
    return this.account.saveSettings(id, changes);
  }

  // Borra la cuenta y todo lo que se guardó con ella
  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @HttpCode(204)
  remove(@CurrentUser() { id }: CurrentUserPayload) {
    return this.account.remove(id);
  }
}
