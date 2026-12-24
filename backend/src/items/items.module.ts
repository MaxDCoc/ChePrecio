// src/items/items.module.ts
import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { AuthModule } from '../auth/auth.module';
import { ItemsController, MyItemsController } from './items.controller';
import { ItemsService } from './items.service';

@Module({
  imports: [AccountModule, AuthModule],
  controllers: [ItemsController, MyItemsController],
  providers: [ItemsService],
})
export class ItemsModule {}
