import { SHARE_GRANT_SCOPES, type ShareGrantScope } from '@bluehub/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VisibilityLevel } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateDataPermissionDto {
  @ApiPropertyOptional({ enum: VisibilityLevel })
  @IsOptional()
  @IsEnum(VisibilityLevel)
  visibility?: VisibilityLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shareFinancialSummary?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shareOperationalMetrics?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shareFundingNeeds?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shareContactDetails?: boolean;
}

export class CreateShareGrantDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  investorProfileId!: string;

  @ApiProperty({ enum: SHARE_GRANT_SCOPES, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(SHARE_GRANT_SCOPES, { each: true })
  scopes!: ShareGrantScope[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

