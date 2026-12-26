import { Provider } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppDataSource } from './data-source';

export const DATA_SOURCE = 'DATA_SOURCE';

export const dbProviders: Provider[] = [
  {
    provide: DATA_SOURCE,
    useFactory: (): Promise<DataSource> => AppDataSource.initialize(),
  },
];
