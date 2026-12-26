import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BudgetAllocationDto } from './planning.dto';

export const accountKinds = ['bank', 'wallet', 'cash', 'benefit'] as const;
export const categoryKinds = ['income', 'expense'] as const;
export const movementKinds = [
  'income',
  'expense',
  'transfer',
  'adjustment',
] as const;
export const paymentMethods = [
  'pix',
  'debit',
  'boleto',
  'cash',
  'voucher',
  'other',
] as const;
export type AccountKind = (typeof accountKinds)[number];
export type CategoryKind = (typeof categoryKinds)[number];
export type MovementKind = (typeof movementKinds)[number];
export type PaymentMethod = (typeof paymentMethods)[number];
export type AdjustmentDirection = 'credit' | 'debit';

export class AccountDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsIn(accountKinds)
  kind!: AccountKind;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  institution?: string;

  @IsBoolean()
  restricted!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  restriction?: string;

  @IsInt()
  @Min(-Number.MAX_SAFE_INTEGER)
  @Max(Number.MAX_SAFE_INTEGER)
  openingCents!: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  openingDate!: string;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class CategoryDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsIn(categoryKinds)
  kind!: CategoryKind;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class PlaceDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  detail?: string;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class MovementDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BudgetAllocationDto)
  budgetAllocations?: BudgetAllocationDto[];

  @IsIn(movementKinds)
  kind!: MovementKind;

  @IsUUID('4')
  accountId!: string;

  @IsOptional()
  @IsUUID('4')
  destinationId?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsOptional()
  @IsUUID('4')
  placeId?: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountCents!: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  effectiveDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  source?: string;

  @IsOptional()
  @IsIn(paymentMethods)
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsIn(['credit', 'debit'])
  adjustmentDirection?: AdjustmentDirection;
}

export class VersionDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class CorrectMovementDto extends MovementDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class LedgerQuery {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  to?: string;

  @IsOptional()
  @IsIn(movementKinds)
  kind?: MovementKind;

  @IsOptional()
  @IsUUID('4')
  accountId?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsOptional()
  @IsUUID('4')
  placeId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  includeCanceled?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
