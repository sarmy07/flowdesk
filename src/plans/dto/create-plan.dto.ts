import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { BillingInterval } from 'src/common/enums/billing.interval.enum';

export class CreatePlanDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty()
  @IsEnum(BillingInterval)
  billingInterval: BillingInterval;

  @ApiProperty()
  @IsNumber()
  @IsInt()
  @Min(1)
  maxMembers: number;

  @ApiProperty()
  @IsNumber()
  @IsInt()
  @Min(1)
  maxProjects: number;
}
