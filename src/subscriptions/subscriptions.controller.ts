import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt.auth.guard';
import { ApiOperation } from '@nestjs/swagger';
import { User } from 'src/users/entities/user.entity';
import { CurrentUser } from 'src/auth/decorators/current.user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Post()
  create(
    @Body() createSubscriptionDto: CreateSubscriptionDto,
    @CurrentUser() user: User,
  ) {
    return this.subscriptionsService.create(
      createSubscriptionDto,
      user.id,
      user.role,
    );
  }

  @Get('organization/:organizationId')
  findAll(@Param('organizationId') organizationId: string) {
    return this.subscriptionsService.findAllSubcriptionsForOrganization(
      organizationId,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.subscriptionsService.findOne(id);
  }

  @ApiOperation({ summary: 'Cancel Plan' })
  @Patch(':organizationId/cancel/subscriptionId')
  cancelSUbscription(
    @Param('subscriptionId') subscriptionId: string,
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: User,
  ) {
    return this.subscriptionsService.cancelSubscription(
      subscriptionId,
      organizationId,
      user.id,
    );
  }

  @ApiOperation({ summary: 'Renew Plan' })
  @Patch(':id/renew')
  renewSubscription(
    @Param('subscriptionId') subscriptionId: string,
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: User,
  ) {
    return this.subscriptionsService.renewSubscription(
      subscriptionId,
      organizationId,
      user.id,
    );
  }

  @ApiOperation({
    summary: 'change plan -  Admin or Owner Only',
  })
  @Patch(':organizationId/change-plan')
  changePlan(
    @Param('organizationId') organizationId: string,
    @Body('planId') planId: string,
    @CurrentUser() user: User,
  ) {
    return this.subscriptionsService.changePlan(
      organizationId,
      planId,
      user.id,
      user.role,
    );
  }
}
