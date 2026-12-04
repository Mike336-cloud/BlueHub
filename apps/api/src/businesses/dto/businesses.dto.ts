import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BusinessStage } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateBusinessDto {
  @ApiProperty({ example: 'Watamu Sustainable Aquaculture Ltd' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'Coastal aquaculture enterprise farming tilapia and mud crabs using solar aeration.' })
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description!: string;

  @ApiProperty({ description: 'Sector ID from GET /api/v1/sectors' })
  @IsString()
  @MinLength(1)
  sectorId!: string;

  @ApiProperty({ description: 'BusinessCategory ID belonging to the chosen sector' })
  @IsString()
  @MinLength(1)
  categoryId!: string;

  @ApiPropertyOptional({ example: 2022 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(2030)
  yearEstablished?: number;

  @ApiPropertyOptional({ enum: BusinessStage, default: BusinessStage.EARLY })
  @IsOptional()
  @IsEnum(BusinessStage)
  stage?: BusinessStage;

  @ApiProperty({ example: 'Kilifi' })
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  county!: string;

  @ApiPropertyOptional({ example: 'Watamu' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  town?: string;

  @ApiProperty({ type: [String], example: ['Fresh Tilapia', 'Mud Crabs'] })
  @IsArray()
  @IsString({ each: true })
  productsServices!: string[];

  @ApiPropertyOptional({ example: 'Coastal hotels and local fish markets' })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  targetCustomers?: string;

  @ApiPropertyOptional({ example: 'https://example.ke' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  websiteUrl?: string;

  @ApiPropertyOptional({ example: 'info@watamuaqua.ke' })
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({ example: '+254700112233' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string;

  @ApiPropertyOptional({ example: '4 tonnes/month pond harvest capacity' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  operationalCapacity?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50000)
  employeeCount?: number;

  @ApiPropertyOptional({
    description: 'Optional sector-specific profile values validated against Sector.profileSchema',
  })
  @IsOptional()
  @IsObject()
  sectorData?: Record<string, unknown>;
}

export class UpdateBusinessDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(2030)
  yearEstablished?: number;

  @ApiPropertyOptional({ enum: BusinessStage })
  @IsOptional()
  @IsEnum(BusinessStage)
  stage?: BusinessStage;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  county?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  town?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  productsServices?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  targetCustomers?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true })
  websiteUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  operationalCapacity?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50000)
  employeeCount?: number;
}

export class UpsertBusinessProfileDto {
  @ApiPropertyOptional({
    description: 'Sector-specific attributes validated against the business sector profileSchema',
  })
  @IsOptional()
  @IsObject()
  sectorData?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  growthObjectives?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  seekingFunding?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  fundingAmountMin?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  fundingAmountMax?: number;

  @ApiPropertyOptional({ default: 'KES' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  fundingPurpose?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  partnershipInterests?: string[];
}

