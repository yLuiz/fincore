import {
  Body,
  Controller,
  Get,
  Headers,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthModule, SessionGuard } from '../auth/auth.module';
import type { SessionRequest } from '../auth/auth.module';
import { CatalogService } from './catalog.service';
import {
  AccountDto,
  CategoryDto,
  CorrectMovementDto,
  LedgerQuery,
  MovementDto,
  PlaceDto,
  VersionDto,
} from './finance.dto';
import { FinanceStore, todayIn, idempotencyKey as key } from './finance.store';
import { MovementsService } from './movements.service';
import { ImportsService } from './imports.service';
import { ImportsController, PlanningController } from './planning.controller';
import { BudgetsService, GoalsService } from './planning.service';

const uuid = new ParseUUIDPipe({ version: '4' });

@Controller('finance')
@UseGuards(SessionGuard)
class FinanceController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly movements: MovementsService,
  ) {}

  @Get('overview')
  overview(@Req() request: SessionRequest) {
    return this.catalog.overview(request.profile.id);
  }

  @Post('accounts')
  createAccount(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Body() dto: AccountDto,
  ) {
    return this.catalog.saveAccount(
      request.profile.id,
      key(idempotency),
      dto,
      todayIn(request.get('x-time-zone')),
    );
  }

  @Patch('accounts/:id')
  updateAccount(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Param('id', uuid) id: string,
    @Body() dto: AccountDto,
  ) {
    return this.catalog.saveAccount(
      request.profile.id,
      key(idempotency),
      dto,
      todayIn(request.get('x-time-zone')),
      id,
    );
  }

  @Get('categories')
  categories(@Req() request: SessionRequest) {
    return this.catalog.categories(request.profile.id);
  }

  @Post('categories')
  createCategory(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Body() dto: CategoryDto,
  ) {
    return this.catalog.saveCategory(request.profile.id, key(idempotency), dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Param('id', uuid) id: string,
    @Body() dto: CategoryDto,
  ) {
    return this.catalog.saveCategory(
      request.profile.id,
      key(idempotency),
      dto,
      id,
    );
  }

  @Get('places')
  places(@Req() request: SessionRequest) {
    return this.catalog.places(request.profile.id);
  }

  @Post('places')
  createPlace(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Body() dto: PlaceDto,
  ) {
    return this.catalog.savePlace(request.profile.id, key(idempotency), dto);
  }

  @Patch('places/:id')
  updatePlace(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Param('id', uuid) id: string,
    @Body() dto: PlaceDto,
  ) {
    return this.catalog.savePlace(
      request.profile.id,
      key(idempotency),
      dto,
      id,
    );
  }

  @Get('movements')
  list(@Req() request: SessionRequest, @Query() filter: LedgerQuery) {
    return this.movements.list(request.profile.id, filter);
  }

  @Get('movements/:id')
  detail(@Req() request: SessionRequest, @Param('id', uuid) id: string) {
    return this.movements.detail(request.profile.id, id);
  }

  @Post('movements')
  createMovement(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Body() dto: MovementDto,
  ) {
    return this.movements.create(
      request.profile.id,
      key(idempotency),
      dto,
      todayIn(request.get('x-time-zone')),
    );
  }

  @Patch('movements/:id')
  correctMovement(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Param('id', uuid) id: string,
    @Body() dto: CorrectMovementDto,
  ) {
    return this.movements.correct(
      request.profile.id,
      id,
      key(idempotency),
      dto,
      todayIn(request.get('x-time-zone')),
    );
  }

  @Post('movements/:id/cancel')
  cancelMovement(
    @Req() request: SessionRequest,
    @Headers('idempotency-key') idempotency: string,
    @Param('id', uuid) id: string,
    @Body() dto: VersionDto,
  ) {
    return this.movements.cancel(
      request.profile.id,
      id,
      key(idempotency),
      dto.expectedVersion,
    );
  }
}

@Module({
  imports: [AuthModule],
  controllers: [FinanceController, PlanningController, ImportsController],
  providers: [
    FinanceStore,
    CatalogService,
    MovementsService,
    BudgetsService,
    GoalsService,
    ImportsService,
  ],
})
export class FinanceModule {}
