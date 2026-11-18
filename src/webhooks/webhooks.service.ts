/*
https://docs.nestjs.com/providers#services
*/

import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PaymentStatus } from 'src/common/enums/payment.status.enum';
import { PaymentService } from 'src/payment/payment.service';
import { createHmac } from 'crypto';

@Injectable()
export class WebhooksService {
  constructor(private readonly paymentService: PaymentService) {}

  async handlePaystackWebhook(body: any, signature: string, rawBody: Buffer) {
    const secretKey = process.env.PAYSTACK_SECRET_KEY!;

    const expectedSignature = createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex');

    // console.log('EXPECTED SIGNATURE:', expectedSignature);
    // console.log('RECEIVED:', signature);

    if (expectedSignature !== signature) {
      throw new UnauthorizedException('Invalid Paystack signature');
    }

    // console.log('PAYSTACK SIGNATURE:', signature);
    const event = body.event;
    const reference = body.data.reference;

    if (event === 'charge.success') {
      await this.paymentService.processSuccessfulPayment(reference);
    }

    return {
      message: 'Webhook processed',
    };
  }
}
