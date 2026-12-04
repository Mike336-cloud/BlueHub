import { SHARE_GRANT_SCOPES, type ShareGrantScope } from '@bluehub/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ConnectionStatus } from '@prisma/client';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateConnectionRequestDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  businessId!: string;

  @ApiProperty({ example: 'Interested in exploring cold-chain equipment financing.' })
  @IsString()
  @MinLength(10)
  @MaxLength(1500)
  message!: string;
}

export class RespondConnectionDto {
  @ApiProperty({ enum: [ConnectionStatus.ACCEPTED, ConnectionStatus.DECLINED] })
  @IsIn([ConnectionStatus.ACCEPTED, ConnectionStatus.DECLINED])
  status!: 'ACCEPTED' | 'DECLINED';

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  responseNote?: string;

  @ApiPropertyOptional({
    enum: SHARE_GRANT_SCOPES,
    isArray: true,
    description: 'Optional scopes to explicitly grant if accepting the connection',
  })
  @IsOptional()
  @IsArray()
  @IsIn(SHARE_GRANT_SCOPES, { each: true })
  grantScopes?: ShareGrantScope[];
}
