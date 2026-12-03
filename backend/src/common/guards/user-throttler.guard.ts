import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { isDevModeEnabled } from '../../dev-mode/dev-mode.state';

/** Đếm lượt theo tài khoản đã đăng nhập (sau `JwtAuthGuard`), không theo IP. */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ user?: { id?: string } }>();
    if (
      isDevModeEnabled(req.user?.id) &&
      context.getClass().name !== 'AuthController'
    ) {
      return Promise.resolve(true);
    }
    return super.canActivate(context);
  }

  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const userId = (req.user as { id?: string } | undefined)?.id;
    return userId ? Promise.resolve(`user:${userId}`) : super.getTracker(req);
  }
}
