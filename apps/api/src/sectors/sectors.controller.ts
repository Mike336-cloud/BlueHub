import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
  Roles,
} from '../common/decorators/auth.decorators';
import { CreateCategoryDto, CreateSectorDto, UpdateSectorDto } from './dto/sectors.dto';
import { SectorsService, SectorView } from './sectors.service';

@ApiTags('Sectors')
@Controller('sectors')
export class SectorsController {
  constructor(private readonly sectorsService: SectorsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active Blue Economy sectors, categories, and profile schemas' })
  async listPublic(): Promise<SectorView[]> {
    return this.sectorsService.listPublicSectors();
  }

  @Get('all')
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: list all sectors regardless of status' })
  async listAll(): Promise<SectorView[]> {
    return this.sectorsService.listAllSectors();
  }

  @Public()
  @Get(':slugOrId')
  @ApiOperation({ summary: 'Get an active sector and its profile field schema by slug or ID' })
  async getOne(@Param('slugOrId') slugOrId: string): Promise<SectorView> {
    return this.sectorsService.getSectorBySlugOrId(slugOrId);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: register a new Blue Economy sector' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSectorDto,
  ): Promise<SectorView> {
    return this.sectorsService.createSector(user.id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: update sector metadata or field schema' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSectorDto,
  ): Promise<SectorView> {
    return this.sectorsService.updateSector(id, user.id, dto);
  }

  @Post(':id/categories')
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: add a business category to a sector' })
  async addCategory(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCategoryDto,
  ): Promise<ReturnType<SectorsService['addCategory']>> {
    return this.sectorsService.addCategory(id, user.id, dto);
  }
}

