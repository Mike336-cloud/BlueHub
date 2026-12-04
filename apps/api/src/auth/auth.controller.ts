import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
} from '../common/decorators/auth.decorators';
import { AuthService, SanitizedUserView } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const cookieSecureEnv = this.configService.get<string>('COOKIE_SECURE');
    const secureCookie = cookieSecureEnv ? cookieSecureEnv === 'true' : isProd;
    const refreshDays = this.configService.get<number>('JWT_REFRESH_EXPIRES_DAYS') ?? 7;

    res.cookie('bluehub_access', accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/api/v1',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('bluehub_refresh', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookie,
      path: '/api/v1/auth',
      maxAge: refreshDays * 24 * 60 * 60 * 1000,
    });
  }

  private clearAuthCookies(res: Response): void {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const cookieSecureEnv = this.configService.get<string>('COOKIE_SECURE');
    const secureCookie = cookieSecureEnv ? cookieSecureEnv === 'true' : isProd;
    res.clearCookie('bluehub_access', { path: '/api/v1', sameSite: 'lax', secure: secureCookie });
    res.clearCookie('bluehub_refresh', { path: '/api/v1/auth', sameSite: 'lax', secure: secureCookie });
  }

  private extractMeta(req: Request): { ipAddress?: string; userAgent?: string } {
    return {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new BUSINESS_OWNER or INVESTOR account' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SanitizedUserView; accessToken: string }> {
    const result = await this.authService.register(dto, this.extractMeta(req));
    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user and issue HTTP-only session cookies + access token' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SanitizedUserView; accessToken: string }> {
    const result = await this.authService.login(dto, this.extractMeta(req));
    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token cookie and issue fresh access token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SanitizedUserView; accessToken: string }> {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const rawRefreshToken =
      typeof cookies?.['bluehub_refresh'] === 'string' ? cookies['bluehub_refresh'] : undefined;
    const result = await this.authService.refresh(rawRefreshToken, this.extractMeta(req));
    this.setAuthCookies(res, result.accessToken, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke refresh token and clear session cookies' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const rawRefreshToken =
      typeof cookies?.['bluehub_refresh'] === 'string' ? cookies['bluehub_refresh'] : undefined;
    const user = (req as Request & { user?: AuthenticatedUser }).user;
    await this.authService.logout(rawRefreshToken, user?.id, this.extractMeta(req));
    this.clearAuthCookies(res);
    return { success: true };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return current authenticated user, profile, and onboarding state' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<ReturnType<AuthService['getSessionSummary']>> {
    return this.authService.getSessionSummary(user.id);
  }
}

