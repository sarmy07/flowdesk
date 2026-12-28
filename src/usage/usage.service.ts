import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UpdateUsageDto } from './dto/update-usage.dto';
import { EntityManager, Repository } from 'typeorm';
import { Usage } from './entities/usage.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { OrganizationsService } from 'src/organizations/organizations.service';
import { SubscriptionsService } from 'src/subscriptions/subscriptions.service';

@Injectable()
export class UsageService {
  constructor(
    @InjectRepository(Usage)
    private readonly usageRepo: Repository<Usage>,

    @Inject(forwardRef(() => SubscriptionsService))
    private readonly subscriptionService: SubscriptionsService,

    @Inject(forwardRef(() => OrganizationsService))
    private readonly organizationService: OrganizationsService,
  ) {}

  async create(organizationId: string, members: number) {
    await this.organizationService.findOne(organizationId);
    const usage = this.usageRepo.create({
      organizationId,
      members,
    });

    return await this.usageRepo.save(usage);
  }

  async getUsage(organizationId: string) {
    const usage = await this.usageRepo.findOne({
      where: {
        organizationId,
      },
    });
    if (!usage) throw new NotFoundException();

    return usage;
  }

  async incrementMembers(organizationId: string, manager?: EntityManager) {
    const usageRepo = manager ? manager.getRepository(Usage) : this.usageRepo;

    // const usage = await this.findOne(organizationId);
    const usage = await usageRepo.findOne({
      where: { organizationId },
    });
    if (!usage) throw new NotFoundException('Usage not found');

    usage.members += 1;

    // return await this.usageRepo.save(usage);
    return await usageRepo.save(usage);
  }

  async decrementMembers(organizationId: string, manager?: EntityManager) {
    const usageRepo = manager ? manager.getRepository(Usage) : this.usageRepo;

    // const usage = await this.findOne(organizationId);
    const usage = await usageRepo.findOne({
      where: { organizationId },
    });
    if (!usage) throw new NotFoundException();

    if (usage.members <= 0)
      throw new BadRequestException('Member usage cannot be negative');
    usage.members -= 1;

    return await usageRepo.save(usage);
  }

  async incrementProjects(organizationId: string, manager?: EntityManager) {
    const usageRepo = manager ? manager.getRepository(Usage) : this.usageRepo;

    const usage = await usageRepo.findOne({
      where: {
        organizationId,
      },
    });

    if (!usage) throw new NotFoundException();

    usage.projects += 1;
    // return await this.usageRepo.save(usage);
    return await usageRepo.save(usage);
  }

  async decrementProjects(organizationId: string, manager?: EntityManager) {
    const usageRepo = manager ? manager.getRepository(Usage) : this.usageRepo;

    const usage = await usageRepo.findOne({
      where: {
        organizationId,
      },
    });

    if (!usage) throw new NotFoundException();
    if (usage.projects <= 0)
      throw new BadRequestException('Project usage cannot be negative');

    usage.projects -= 1;
    // return await this.usageRepo.save(usage);
    return await usageRepo.save(usage);
  }

  async checkProjectLimit(organizationId: string, manager: EntityManager) {
    const activeSub =
      await this.subscriptionService.findActiveByOrganization(organizationId);
    if (!activeSub) throw new NotFoundException();

    // const usageRepo = manager ? manager.getRepository(Usage) : this.usageRepo;
    const usageRepo = manager.getRepository(Usage);

    const usage = await usageRepo.findOne({
      where: {
        organizationId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });
    if (!usage) throw new NotFoundException('Usage not found');
    // const usage = await this.getUsage(organizationId);

    if (usage.projects >= activeSub.plan.maxProjects) {
      throw new ForbiddenException('project limit reached');
    }
    return true;
  }

  findAll() {
    return `This action returns all usage`;
  }

  async findOne(organizationId: string) {
    return await this.usageRepo.findOne({
      where: {
        organizationId,
      },
    });
  }

  update(id: number, updateUsageDto: UpdateUsageDto) {
    return `This action updates a #${id} usage`;
  }

  remove(id: number) {
    return `This action removes a #${id} usage`;
  }
}
