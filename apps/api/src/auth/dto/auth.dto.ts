import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'amani@coastalventures.ke' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8, maxLength: 128, example: 'CoastalBlue2026!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ enum: ['BUSINESS_OWNER', 'INVESTOR'], example: 'BUSINESS_OWNER' })
  @IsIn(['BUSINESS_OWNER', 'INVESTOR'])
  role!: 'BUSINESS_OWNER' | 'INVESTOR';

  @ApiProperty({ example: 'Amani Kazungu' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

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
}

export class LoginDto {
  @ApiProperty({ example: 'pwani.owner@bluehub.local' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'BlueHubDemo!2026' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

