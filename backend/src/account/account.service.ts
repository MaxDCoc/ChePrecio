// src/account/account.service.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { UserSettings } from './account.types';

@Injectable()
export class AccountService {
  // En Supabase, las cuentas viven en auth.users. En la computadora, no está.
  private hasAuthTable: Promise<boolean> | null = null;

  constructor(private readonly db: DataSource) {}

  async findSettings(userId: string): Promise<UserSettings> {
    const [row] = await this.db.query<{ data: UserSettings }[]>(
      'SELECT data FROM user_settings WHERE user_id = $1',
      [userId],
    );
    return row?.data ?? {};
  }

  async saveSettings(
    userId: string,
    changes: UserSettings,
  ): Promise<UserSettings> {
    await this.ensureUser(userId);
    const [row] = await this.db.query<{ data: UserSettings }[]>(
      `INSERT INTO user_settings AS saved (user_id, data) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE
         SET data = saved.data || excluded.data, updated_at = now()
       RETURNING data`,
      [userId, JSON.stringify(changes)],
    );
    return row.data;
  }

  // Todo lo de la persona: sus cosas, sus preferencias y la cuenta misma
  async remove(userId: string): Promise<void> {
    const hasAuthTable = await this.findAuthTable();
    await this.db.transaction(async (manager) => {
      // Las fotos quedan sin nombre: siguen contando para el máximo del día. Si
      // no, con borrar la cuenta alcanzaría para saltearlo.
      await manager.query(
        'UPDATE scans SET user_id = NULL WHERE user_id = $1',
        [userId],
      );
      await manager.query('DELETE FROM users WHERE id = $1', [userId]);
      if (hasAuthTable) {
        await manager.query('DELETE FROM auth.users WHERE id = $1', [userId]);
      }
    });
  }

  // La primera vez que alguien guarda algo. Un ingreso sigue valiendo un rato
  // después de borrar la cuenta: que no la vuelva a crear.
  async ensureUser(userId: string): Promise<void> {
    if (await this.findAuthTable()) {
      const found = await this.db.query<unknown[]>(
        'SELECT 1 FROM auth.users WHERE id = $1',
        [userId],
      );
      if (found.length === 0) {
        throw new UnauthorizedException('Esa cuenta ya no existe.');
      }
    }
    await this.db.query(
      'INSERT INTO users (id) VALUES ($1) ON CONFLICT DO NOTHING',
      [userId],
    );
  }

  private findAuthTable(): Promise<boolean> {
    this.hasAuthTable ??= this.db
      .query<{ found: boolean }[]>(
        `SELECT to_regclass('auth.users') IS NOT NULL AS found`,
      )
      .then(([{ found }]) => found)
      .catch((error: unknown) => {
        this.hasAuthTable = null;
        throw error;
      });
    return this.hasAuthTable;
  }
}
