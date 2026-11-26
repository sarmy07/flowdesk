/*
https://docs.nestjs.com/providers#services
*/

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { PaymentService } from 'src/payment/payment.service';
import { createHmac, timingSafeEqual } from 'crypto';

@Injectable()
export class WebhooksService {
  constructor(private readonly paymentService: PaymentService) {}

  async handlePaystackWebhook(body: any, signature: string, rawBody: Buffer) {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      throw new InternalServerErrorException(
        'paystack secret key is not configured',
      );
    }

    const expectedSignature = createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex');

    // console.log('EXPECTED SIGNATURE:', expectedSignature);
    // console.log('RECEIVED:', signature);

    const expectedBuffer = Buffer.from(expectedSignature, 'hex');
    const receivedBuffer = Buffer.from(signature, 'hex');

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      throw new UnauthorizedException('invalid Paystack Signature');
    }

    // console.log('PAYSTACK SIGNATURE:', signature);
    if (
      !body ||
      typeof body.event !== 'string' ||
      !body.data ||
      typeof body.data.reference !== 'string' ||
      !body.data.reference.trim()
    ) {
      throw new BadRequestException('Invalid webhook payload');
    }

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
