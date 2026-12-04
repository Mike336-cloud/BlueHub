import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SectorStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateSectorDto {
  @ApiProperty({ example: 'maritime-transport-logistics' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase alphanumeric with hyphens',
  })
  slug!: string;

  @ApiProperty({ example: 'Maritime Transport, Ports and Logistics' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'Coastal shipping, port logistics, and marine freight services.' })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  description!: string;

  @ApiProperty({ example: 'ship' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  icon!: string;

  @ApiPropertyOptional({ enum: SectorStatus, default: SectorStatus.ACTIVE })
  @IsOptional()
  @IsEnum(SectorStatus)
  status?: SectorStatus;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiProperty({
    description: 'SectorProfileSchemaDefinition JSON object defining sector-specific fields',
    example: {
      version: 1,
      fields: [{ key: 'fleetSize', label: 'Fleet Size', type: 'number', required: true }],
    },
  })
  @IsObject()
  profileSchema!: Record<string, unknown>;
}

export class UpdateSectorDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  icon?: string;

  @ApiPropertyOptional({ enum: SectorStatus })
  @IsOptional()
  @IsEnum(SectorStatus)
  status?: SectorStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  profileSchema?: Record<string, unknown>;
}

export class CreateCategoryDto {
  @ApiProperty({ example: 'coastal-freight' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lowercase alphanumeric with hyphens',
  })
  slug!: string;

  @ApiProperty({ example: 'Coastal Freight Operators' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

