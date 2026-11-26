import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Subscription } from './entities/subscription.entity';
import { DataSource, Repository } from 'typeorm';
import { PlansService } from 'src/plans/plans.service';
import { OrganizationsService } from 'src/organizations/organizations.service';
import { SubscriptionStatus } from 'src/common/enums/subscription.status.enum';
import { BillingInterval } from 'src/common/enums/billing.interval.enum';
import { UsersService } from 'src/users/users.service';
import { OrganizationRole } from 'src/common/enums/organization-role.enum';
import { MembershipsService } from 'src/memberships/memberships.service';
import { Role } from 'src/common/enums/user.role.enum';

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(Subscription)
    private readonly subcriptionRepo: Repository<Subscription>,
    private readonly userService: UsersService,
    private readonly planService: PlansService,
    @Inject(forwardRef(() => OrganizationsService))
    private readonly organizationService: OrganizationsService,
    private readonly membershipService: MembershipsService,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateSubscriptionDto, userId: string, userRole: Role) {
    await this.assertCanManageSubscription(
      userId,
      dto.organizationId,
      userRole,
    );

    const organization = await this.organizationService.findOne(
      dto.organizationId,
    );
    if (!organization) throw new NotFoundException();

    const plan = await this.planService.findOne(dto.planId);
    if (!plan) throw new NotFoundException();

    if (!plan.isActive) {
      throw new ConflictException('plan is no longer active');
    }

    const existingSub = await this.subcriptionRepo.findOne({
      where: {
        organizationId: dto.organizationId,
        status: SubscriptionStatus.ACTIVE,
      },
    });
    if (existingSub) {
      throw new ConflictException();
    }

    // calculate sub dates
    const startDate = new Date();
    const endDate = new Date(startDate);

    if (plan.billingInterval === BillingInterval.MONTHLY) {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    if (plan.billingInterval === BillingInterval.YEARLY) {
      endDate.setFullYear(endDate.getFullYear() + 1);
    }

    const subscription = this.subcriptionRepo.create({
      organizationId: dto.organizationId,
      planId: dto.planId,
      status: SubscriptionStatus.PENDING,
      startDate,
      endDate,
    });

    return await this.subcriptionRepo.save(subscription);
  }

  async activateSubscription(subscriptionId: string) {
    const sub = await this.subcriptionRepo.findOne({
      where: {
        id: subscriptionId,
      },
    });
    if (!sub) throw new NotFoundException('subscription not found');

    if (sub.status === SubscriptionStatus.ACTIVE) return;

    if (sub.status !== SubscriptionStatus.PENDING) {
      throw new BadRequestException('only pending status can be activated');
    }

    sub.status = SubscriptionStatus.ACTIVE;

    return await this.subcriptionRepo.save(sub);
  }

  async findAllSubcriptionsForOrganization(organizationId: string) {
    const organization = await this.organizationService.findOne(organizationId);
    if (!organization) throw new NotFoundException();

    return await this.subcriptionRepo.find({
      where: {
        organizationId: organization.id,
      },
      relations: {
        plan: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(id: string) {
    const subscription = await this.subcriptionRepo.findOne({
      where: {
        id,
      },
      relations: {
        plan: true,
        organization: true,
      },
    });

    if (!subscription) throw new NotFoundException();
    return subscription;
  }

  async findActiveByOrganization(organizationId: string) {
    return await this.subcriptionRepo.findOne({
      where: {
        organizationId,
        status: SubscriptionStatus.ACTIVE,
      },
      relations: {
        plan: true,
      },
    });
  }

  async assertCanManageSubscription(
    userId: string,
    organizationId: string,
    userRole: Role,
  ) {
    if (userRole === Role.ADMIN) return;

    const membership =
      await this.membershipService.findOrganizationByUserMembership(
        userId,
        organizationId,
      );

    if (!membership)
      throw new ForbiddenException(
        'you are not a memeber of this organization',
      );

    if (membership.role !== OrganizationRole.OWNER) {
      throw new ForbiddenException(
        'only owner of organization can perform this action',
      );
    }
  }

  async assignFreePlan(organizationId: string) {
    const plan = await this.planService.findByName('Free');
    if (!plan) throw new NotFoundException();

    if (!plan.isActive) throw new ConflictException('Plan is not active');

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setFullYear(endDate.getFullYear() + 1);

    const subscription = this.subcriptionRepo.create({
      planId: plan.id,
      organizationId,
      startDate,
      endDate,
    });

    subscription.status = SubscriptionStatus.ACTIVE;

    return await this.subcriptionRepo.save(subscription);
  }

  async cancelSubscription(
    subscriptionId: string,
    userId: string,
    organizationId: string,
  ) {
    const user = await this.userService.findOne(userId);
    if (!user) throw new NotFoundException('user not found');

    const membership =
      await this.membershipService.findOrganizationByUserMembership(
        organizationId,
        userId,
      );
    if (!membership) throw new NotFoundException();

    if (
      membership.role !== OrganizationRole.ADMIN &&
      membership.role !== OrganizationRole.OWNER
    ) {
      throw new ForbiddenException(
        'Only admins and owner can perform this action',
      );
    }
    const subscription = await this.findOne(subscriptionId);

    if (subscription.status === SubscriptionStatus.CANCELLED) {
      throw new ConflictException('Subscription is already cancelled');
    }

    if (subscription.status === SubscriptionStatus.EXPIRED) {
      throw new ConflictException('Expired subscription cannot be cancelled');
    }

    subscription.status = SubscriptionStatus.CANCELLED;

    return await this.subcriptionRepo.save(subscription);
  }

  async renewSubscription(
    subcriptionId: string,
    userId: string,
    organizationId: string,
  ) {
    const user = await this.userService.findOne(userId);
    if (!user) throw new NotFoundException('user not found');

    const membership =
      await this.membershipService.findOrganizationByUserMembership(
        organizationId,
        userId,
      );
    if (!membership) throw new NotFoundException();

    if (
      membership.role !== OrganizationRole.ADMIN &&
      membership.role !== OrganizationRole.OWNER
    ) {
      throw new ForbiddenException(
        'Only admins and owner can perform this action',
      );
    }

    const subscription = await this.subcriptionRepo.findOne({
      where: {
        id: subcriptionId,
      },
      relations: {
        plan: true,
      },
    });

    if (!subscription) throw new NotFoundException();

    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      throw new ConflictException('Only active subcriptions can be renewed');
    }

    if (subscription.plan.billingInterval === BillingInterval.MONTHLY) {
      subscription.endDate.setMonth(subscription.endDate.getMonth() + 1);
    }

    if (subscription.plan.billingInterval === BillingInterval.YEARLY) {
      subscription.endDate.setFullYear(subscription.endDate.getFullYear() + 1);
    }

    return await this.subcriptionRepo.save(subscription);
  }

  async changePlan(
    organizationId: string,
    planId: string,
    userId: string,
    userRole: Role,
  ) {
    await this.assertCanManageSubscription(userId, organizationId, userRole);

    const organization = await this.organizationService.findOne(organizationId);
    if (!organization) throw new NotFoundException();

    const newPlan = await this.planService.findOne(planId);
    if (!newPlan.isActive) throw new BadRequestException('plan is not active');

    return this.dataSource.transaction(async (manager) => {
      const currentSubscription = await manager.findOne(Subscription, {
        where: {
          organizationId,
          status: SubscriptionStatus.ACTIVE,
        },
      });

      if (!currentSubscription) {
        throw new NotFoundException('No active subscription found');
      }

      if (currentSubscription.planId === planId) {
        throw new ConflictException(
          'Your organization is already subscribed to this plan',
        );
      }

      currentSubscription.status = SubscriptionStatus.CANCELLED;
      await manager.save(Subscription, currentSubscription);

      const startDate = new Date();
      const endDate = new Date(startDate);

      if (newPlan.billingInterval === BillingInterval.MONTHLY) {
        endDate.setMonth(endDate.getMonth() + 1);
      }

      if (newPlan.billingInterval === BillingInterval.YEARLY) {
        endDate.setFullYear(endDate.getFullYear() + 1);
      }

      const newSubscription = manager.create(Subscription, {
        organizationId,
        planId,
        status: SubscriptionStatus.ACTIVE,
        startDate,
        endDate,
      });

      return await manager.save(Subscription, newSubscription);
    });
  }
}
