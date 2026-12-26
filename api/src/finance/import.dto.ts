import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { paymentMethods } from './finance.dto';
import type { PaymentMethod } from './finance.dto';

export const maxImportBytes = 1024 * 1024;
export const delimiters = [',', ';', '\t'] as const;
export const dateFormats = ['ymd', 'dmy', 'mdy'] as const;
export const decimals = ['dot', 'comma'] as const;
export type Delimiter = (typeof delimiters)[number];
export type DateFormat = (typeof dateFormats)[number];
export type Decimal = (typeof decimals)[number];

export class DocumentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  filename!: string;

  @IsIn(['csv', 'ofx'])
  format!: 'csv' | 'ofx';

  @IsString()
  @MinLength(4)
  @MaxLength(Math.ceil(maxImportBytes / 3) * 4)
  content!: string;
}

export class ImportPreviewDto extends DocumentDto {
  @IsOptional()
  @IsIn(delimiters)
  delimiter?: Delimiter;

  @IsOptional()
  @IsBoolean()
  hasHeader?: boolean;
}

export class CsvMappingDto {
  @IsIn(delimiters)
  delimiter!: Delimiter;
  @IsBoolean()
  hasHeader!: boolean;
  @IsIn(dateFormats)
  dateFormat!: DateFormat;
  @IsIn(decimals)
  decimal!: Decimal;
  @IsInt()
  @Min(0)
  @Max(99)
  date!: number;
  @IsInt()
  @Min(0)
  @Max(99)
  description!: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  signed?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  credit?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  debit?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  currency?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  externalId?: number;
  @IsOptional()
  @IsString()
  @MaxLength(120)
  issuer?: string;
}

export class CreateImportDto extends DocumentDto {
  @IsUUID('4')
  accountId!: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CsvMappingDto)
  csv?: CsvMappingDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4999)
  statement?: number;
}

export class ImportPageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  offset?: number;
}

export class ResolveImportDto {
  @IsIn(['link', 'create', 'discard', 'duplicate'])
  action!: 'link' | 'create' | 'discard' | 'duplicate';

  @IsOptional()
  @IsUUID('4')
  movementId?: string;
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;
  @IsOptional()
  @IsUUID('4')
  placeId?: string;
  @IsOptional()
  @IsIn(paymentMethods)
  paymentMethod?: PaymentMethod;
  @IsOptional()
  @IsString()
  @MaxLength(120)
  source?: string;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
  @IsOptional()
  @IsBoolean()
  ignoreBankId?: boolean;
}
