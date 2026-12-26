import { Global, Module } from '@nestjs/common';
import { dbProviders } from './db.provider';

@Global()
@Module({
  providers: [...dbProviders],
  exports: [...dbProviders],
})
export class DatabaseModule {}
