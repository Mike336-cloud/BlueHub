import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BusinessStage } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpsertInvestorProfileDto {
  @ApiProperty({ example: 'Bahari Coastal Ventures' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  organizationName!: string;

  @ApiProperty({ example: 'Impact Fund' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  investorType!: string;

  @ApiPropertyOptional({ example: 'Supporting sustainable cold-chain and eco-tourism SMEs.' })
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  bio?: string;

  @ApiPropertyOptional({ example: 'Mombasa' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  county?: string;

  @ApiPropertyOptional({ example: 'https://bahariventures.example' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  websiteUrl?: string;

  @ApiPropertyOptional({ type: [String], description: 'Preferred Sector IDs' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredSectorIds?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Mombasa', 'Kilifi', 'Kwale'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredCounties?: string[];

  @ApiPropertyOptional({ enum: BusinessStage, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(BusinessStage, { each: true })
  preferredStages?: BusinessStage[];

  @ApiPropertyOptional({ example: 1000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minTicketKes?: number;

  @ApiPropertyOptional({ example: 10000000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxTicketKes?: number;

  @ApiPropertyOptional({ type: [String], example: ['Equipment Leasing', 'Equity'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  partnershipTypes?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  investmentThesis?: string;
}

