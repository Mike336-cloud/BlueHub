import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class GenerateAiRequestDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class AskBusinessAiDto {
  @ApiProperty({ example: 'Why did my expenses change over recent months and what should I review first?' })
  @IsString()
  @MinLength(5)
  @MaxLength(800)
  question!: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class BusinessScenarioDto {
  @ApiProperty({ example: 15, minimum: -50, maximum: 100 })
  @IsNumber()
  @Min(-50)
  @Max(100)
  revenueChangePercent!: number;

  @ApiProperty({ example: -10, minimum: -50, maximum: 100 })
  @IsNumber()
  @Min(-50)
  @Max(100)
  expenseChangePercent!: number;

  @ApiProperty({ example: 3, minimum: 1, maximum: 6 })
  @IsInt()
  @Min(1)
  @Max(6)
  horizonMonths!: number;
}

export class InvestorMatchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sectorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  county?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['IDEA', 'EARLY', 'GROWTH', 'ESTABLISHED'])
  stage?: 'IDEA' | 'EARLY' | 'GROWTH' | 'ESTABLISHED';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  onlySeekingFunding?: boolean;
}

export class InvestorCompareDto {
  @ApiProperty({ type: [String], minItems: 2, maxItems: 4 })
  @ArrayMinSize(2)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  businessIds!: string[];
}

export class InvestorDueDiligenceDto {
  @ApiProperty()
  @IsString()
  @MinLength(5)
  businessId!: string;

  @ApiProperty({ example: 'What financial and compliance documents are missing before due diligence?' })
  @IsString()
  @MinLength(5)
  @MaxLength(800)
  question!: string;
}


