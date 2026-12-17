import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  LoginRequest,
  LoginRequestSchema,
  MfaConfirmRequest,
  MfaConfirmRequestSchema,
  MfaVerifyRequest,
  MfaVerifyRequestSchema,
} from '@samed/shared';
import { Public, RequestWithUser } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly mfaService: MfaService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body(new ZodValidationPipe(LoginRequestSchema)) body: LoginRequest) {
    return this.authService.login(body);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Req() req: RequestWithUser) {
    return this.authService.logout(req.user!);
  }

  @Get('me')
  me(@Req() req: RequestWithUser) {
    return this.authService.me(req.user!.id);
  }

  @Get('mfa/status')
  mfaStatus(@Req() req: RequestWithUser) {
    return this.mfaService.status(req.user!);
  }

  @Post('mfa/enroll')
  @HttpCode(HttpStatus.OK)
  mfaEnroll(@Req() req: RequestWithUser) {
    return this.mfaService.enroll(req.user!);
  }

  @Post('mfa/confirm')
  @HttpCode(HttpStatus.OK)
  mfaConfirm(
    @Req() req: RequestWithUser,
    @Body(new ZodValidationPipe(MfaConfirmRequestSchema)) body: MfaConfirmRequest,
  ) {
    return this.mfaService.confirm(req.user!, body.code);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  mfaVerify(
    @Req() req: RequestWithUser,
    @Body(new ZodValidationPipe(MfaVerifyRequestSchema)) body: MfaVerifyRequest,
  ) {
    return this.mfaService.verifyStepUp(req.user!, body.code);
  }
}
