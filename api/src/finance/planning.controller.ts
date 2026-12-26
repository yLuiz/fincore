import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../auth/auth.module';
import type { SessionRequest } from '../auth/auth.module';
import { idempotencyKey, todayIn } from './finance.store';
import {
  CreateImportDto,
  ImportPageDto,
  ImportPreviewDto,
  ResolveImportDto,
} from './import.dto';
import { ImportsService } from './imports.service';
import {
  BudgetDto,
  BudgetLimitDto,
  BudgetMonthQuery,
  GoalDto,
  GoalEntryDto,
} from './planning.dto';
import { BudgetsService, GoalsService } from './planning.service';

const uuid = new ParseUUIDPipe({ version: '4' });

@Controller('finance')
@UseGuards(SessionGuard)
export class PlanningController {
  constructor(
    private readonly budgets: BudgetsService,
    private readonly goals: GoalsService,
  ) {}

  @Get('budgets')
  listBudgets(
    @Req() request: SessionRequest,
    @Query() query: BudgetMonthQuery,
  ) {
    return this.budgets.list(request.profile.id, query.month);
  }

  @Post('budgets')
  createBudget(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') key: string,
    @Body() dto: BudgetDto,
  ) {
    return this.budgets.create(request.profile.id, idempotencyKey(key), dto);
  }

  @Patch('budgets/:id')
  changeBudgetLimit(
    @Req() request: SessionRequest,
    @Param('id', uuid) id: string,
    @Headers('idempotency-key') key: string,
    @Body() dto: BudgetLimitDto,
  ) {
    return this.budgets.changeLimit(
      request.profile.id,
      id,
      idempotencyKey(key),
      dto,
    );
  }

  @Get('goals')
  listGoals(@Req() request: SessionRequest) {
    return this.goals.list(request.profile.id);
  }

  @Get('goals/:id/history')
  goalHistory(@Req() request: SessionRequest, @Param('id', uuid) id: string) {
    return this.goals.history(request.profile.id, id);
  }

  @Post('goals')
  createGoal(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') key: string,
    @Body() dto: GoalDto,
  ) {
    return this.goals.create(request.profile.id, idempotencyKey(key), dto);
  }

  @Post('goals/:id/entries')
  writeGoalEntry(
    @Req() request: SessionRequest,
    @Param('id', uuid) id: string,
    @Headers('idempotency-key') key: string,
    @Body() dto: GoalEntryDto,
  ) {
    return this.goals.entry(request.profile.id, id, idempotencyKey(key), dto);
  }
}

@Controller('finance/imports')
@UseGuards(SessionGuard)
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post('preview')
  preview(@Body() dto: ImportPreviewDto) {
    return this.imports.preview(dto);
  }

  @Post()
  create(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') key: string,
    @Body() dto: CreateImportDto,
  ) {
    return this.imports.create(
      request.profile.id,
      idempotencyKey(key),
      dto,
      todayIn(request.get('x-time-zone')),
    );
  }

  @Get()
  batches(@Req() request: SessionRequest, @Query() page: ImportPageDto) {
    return this.imports.batches(request.profile.id, page.offset ?? 0);
  }

  @Get('items/:id')
  item(
    @Req() request: SessionRequest,
    @Param('id', uuid) id: string,
    @Query() page: ImportPageDto,
  ) {
    return this.imports.detail(request.profile.id, id, page.offset ?? 0);
  }

  @Post('items/:id/resolve')
  resolve(
    @Req() request: SessionRequest,
    @Param('id', uuid) id: string,
    @Headers('idempotency-key') key: string,
    @Body() dto: ResolveImportDto,
  ) {
    return this.imports.resolve(
      request.profile.id,
      id,
      idempotencyKey(key),
      dto,
      todayIn(request.get('x-time-zone')),
    );
  }

  @Get(':id/items')
  items(
    @Req() request: SessionRequest,
    @Param('id', uuid) id: string,
    @Query() page: ImportPageDto,
  ) {
    return this.imports.items(request.profile.id, id, page.offset ?? 0);
  }
}
