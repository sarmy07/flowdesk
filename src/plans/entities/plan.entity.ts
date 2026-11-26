import { BillingInterval } from 'src/common/enums/billing.interval.enum';
import { Organization } from 'src/organizations/entities/organization.entity';
import { Payment } from 'src/payment/entities/payment.entity';
import { Subscription } from 'src/subscriptions/entities/subscription.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

@Entity()
export class Plan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  description: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
  })
  price: number;

  @Column({
    type: 'enum',
    enum: BillingInterval,
  })
  billingInterval: BillingInterval;

  @Column({
    default: true,
  })
  isActive: boolean;

  @OneToMany(() => Subscription, (s) => s.plan)
  subscriptions: Subscription[];

  @OneToMany(() => Payment, (p) => p.plan)
  payments: Payment[];

  @VersionColumn()
  version: number;

  @Column({
    type: 'int',
  })
  maxMembers: number;

  @Column({
    type: 'int',
  })
  maxProjects: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
