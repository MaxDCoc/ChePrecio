// src/errors/errors.dto.ts
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ErrorReportDto {
  // El monitor la muestra en GitHub: solo puede ser el nombre de una pantalla
  @Matches(/^[\w/[\]().+-]{1,60}$/)
  place: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  stack?: string;
}
