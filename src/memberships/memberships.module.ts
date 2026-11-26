import { forwardRef, Module } from '@nestjs/common';
import { MembershipsService } from './memberships.service';
import { MembershipsController } from './memberships.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membership } from './entities/membership.entity';
import { UsersModule } from 'src/users/users.module';
import { OrganizationsModule } from 'src/organizations/organizations.module';
import { UsageModule } from 'src/usage/usage.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { SubscriptionsModule } from 'src/subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Membership]),
    forwardRef(() => SubscriptionsModule),
    UsersModule,
    OrganizationsModule,
    UsageModule,
    NotificationsModule,
    AuditLogsModule,
  ],
  controllers: [MembershipsController],
  providers: [MembershipsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}
