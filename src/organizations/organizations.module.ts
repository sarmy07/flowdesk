import { forwardRef, Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from './entities/organization.entity';
import { Membership } from 'src/memberships/entities/membership.entity';
import { UsersModule } from 'src/users/users.module';
import { UsageModule } from 'src/usage/usage.module';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { SubscriptionsModule } from 'src/subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Organization, Membership]),
    UsersModule,
    AuditLogsModule,
    forwardRef(() => UsageModule),
    forwardRef(() => SubscriptionsModule),
  ],
  controllers: [OrganizationsController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
