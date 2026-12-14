import { Global, Module } from '@nestjs/common';
import { UserTimeService } from './user-time.service.js';
import { UsersService } from './users.service.js';

@Global()
@Module({ providers: [UsersService, UserTimeService], exports: [UsersService, UserTimeService] })
export class UsersModule {}
