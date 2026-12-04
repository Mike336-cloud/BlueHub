import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SanitizedUserView } from '../auth/auth.service';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorators';
import { UpdateUserProfileDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user account and profile' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<SanitizedUserView> {
    return this.usersService.getMe(user.id);
  }

  @Patch('me/profile')
  @ApiOperation({ summary: 'Update authenticated user profile details' })
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateUserProfileDto,
  ): Promise<SanitizedUserView> {
    return this.usersService.updateMyProfile(user.id, dto);
  }

  @Post('me/complete-onboarding')
  @ApiOperation({ summary: 'Mark role onboarding complete once prerequisites are satisfied' })
  async completeOnboarding(@CurrentUser() user: AuthenticatedUser): Promise<SanitizedUserView> {
    return this.usersService.completeOnboarding(user.id);
  }
}

