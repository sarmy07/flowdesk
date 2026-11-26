import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Payment } from './entities/payment.entity';
import { DataSource, Repository } from 'typeorm';
import { SubscriptionsService } from 'src/subscriptions/subscriptions.service';
import { PaymentStatus } from 'src/common/enums/payment.status.enum';
import { randomUUID } from 'crypto';
import { OrganizationsService } from 'src/organizations/organizations.service';
import { PlansService } from 'src/plans/plans.service';
import { PaystackService } from './paystack/paystack.service';
import { MembershipsService } from 'src/memberships/memberships.service';
import { Role } from 'src/common/enums/user.role.enum';

@Injectable()
export class PaymentService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    private readonly organizationService: OrganizationsService,
    private readonly planService: PlansService,
    private readonly subscriptionService: SubscriptionsService,
    private readonly memebershipService: MembershipsService,

    private readonly paystackService: PaystackService,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreatePaymentDto, userId: string, userRole: Role) {
    await this.subscriptionService.assertCanManageSubscription(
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

    if (!plan.isActive) throw new BadRequestException('plan is not active');

    const existingSub = await this.subscriptionService.findActiveByOrganization(
      organization.id,
    );

    if (existingSub) {
      throw new ConflictException(
        'Organization already has an active subscription',
      );
    }

    const subscription = await this.subscriptionService.create(
      {
        organizationId: dto.organizationId,
        planId: dto.planId,
      },
      userId,
      userRole,
    );

    const amount = plan.price;
    const reference = `FLOWDESK-${randomUUID()}`;
    const owner = await this.memebershipService.findOrganizationByOwner(
      dto.organizationId,
    );
    if (!owner) {
      throw new NotFoundException('Organization owner not found');
    }
    const email = owner?.user.email;

    const payment = this.paymentRepo.create({
      organizationId: dto.organizationId,
      planId: dto.planId,
      subscriptionId: subscription.id,
      amount,
      status: PaymentStatus.PENDING,
      reference,
      paidAt: null,
    });

    await this.paymentRepo.save(payment);
    try {
      const paystackResponse = await this.paystackService.initializeTransaction(
        email,
        amount,
        reference,
      );

      return {
        payment,
        authorizationUrl: paystackResponse.data.authorization_url,
        reference: paystackResponse.data.reference,
      };
    } catch (error) {
      payment.status = PaymentStatus.FAILED;

      await this.paymentRepo.save(payment);

      throw error;
    }
  }

  async verifyPayment(reference: string) {
    return this.processSuccessfulPayment(reference);
  }

  async processSuccessfulPayment(reference: string) {
    const payment = await this.findByReference(reference);

    if (payment.status === PaymentStatus.SUCCESS) {
      return {
        message: 'Payment already processed',
        payment,
      };
    }

    const verifyPaystack = await this.paystackService.verifyTransaction(
      payment.reference,
    );
    const transaction = verifyPaystack.data;

    if (transaction.status !== 'success') {
      throw new BadRequestException('payment status mismatch');
    }
    //  this is to prevent two simultaneous request - idempotency using database locking
    return this.dataSource.transaction(async (manager) => {
      const paymentRepo = manager.getRepository(Payment);

      const lockedPayment = await paymentRepo.findOne({
        where: { reference },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!lockedPayment) throw new NotFoundException('payment not found');

      if (lockedPayment.status === PaymentStatus.SUCCESS) {
        return {
          message: 'Payment already processed',
          payment: lockedPayment,
        };
      }

      if (transaction.reference !== lockedPayment.reference) {
        throw new BadRequestException('payment reference mismatch');
      }

      const expectedAmount = Math.round(Number(lockedPayment.amount) * 100);
      if (transaction.amount !== expectedAmount) {
        throw new BadRequestException('payment amount mismatch');
      }

      if (transaction.currency !== 'NGN') {
        throw new BadRequestException('currency mismatch');
      }

      if (!lockedPayment.subscriptionId) {
        throw new BadRequestException(
          'Payment is not linked to a subscription',
        );
      }

      const subscription = await this.subscriptionService.activateSubscription(
        lockedPayment.subscriptionId,
      );

      lockedPayment.status = PaymentStatus.SUCCESS;
      lockedPayment.paidAt = new Date();

      await paymentRepo.save(lockedPayment);

      return {
        message: 'Payment processed successfully',
        payment: lockedPayment,
        subscription,
      };
    });
  }

  findAll() {
    return `This action returns all payment`;
  }

  async findByReference(reference: string) {
    const payment = await this.paymentRepo.findOne({
      where: {
        reference,
      },
    });
    if (!payment) {
      throw new NotFoundException();
    }
    return payment;
  }

  async updatePayment(payment: Payment) {
    return await this.paymentRepo.save(payment);
  }

  update(id: number, updatePaymentDto: UpdatePaymentDto) {
    return `This action updates a #${id} payment`;
  }

  remove(id: number) {
    return `This action removes a #${id} payment`;
  }
}
