import {
  IsISO8601,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const monthPattern = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;

export class BudgetMonthQuery {
  @Matches(monthPattern)
  month!: string;
}

export class BudgetDto extends BudgetMonthQuery {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  limitCents!: number;
}

export class BudgetLimitDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  limitCents!: number;
}

export class BudgetAllocationDto {
  @IsUUID('4')
  budgetId!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountCents!: number;
}

export class GoalDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsUUID('4')
  accountId!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  targetCents!: number;

  @IsOptional()
  @Matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  dueDate?: string;
}

export class GoalEntryDto {
  @IsIn(['deposit', 'withdrawal'])
  action!: 'deposit' | 'withdrawal';

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountCents!: number;
}
