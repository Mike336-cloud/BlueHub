import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateUserProfileDto {
  @ApiPropertyOptional({ example: 'Amani Kazungu' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ example: '+254700123456' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @ApiPropertyOptional({ example: 'Kilifi' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  county?: string;

  @ApiPropertyOptional({ example: 'Watamu' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  town?: string;

  @ApiPropertyOptional({ example: 'Coastal aquaculture operations lead.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

