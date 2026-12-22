import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Module,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { authenticator } from "otplib";
import { IsEmail, IsIn, IsOptional, IsString, Matches, MinLength } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";
import { NotificationsService } from "../notifications/notifications.service";
import {
  decryptSecret,
  encryptSecret,
  generateNumericOtp,
  hmacSha256Hex,
  timingSafeEqualHex,
} from "../common/crypto.util";
import { AuthUser, CurrentUser, Public, Roles } from "../common/roles";
import { loadConfig } from "../config/env";

const PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;

class RequestOtpDto {
  @Matches(PHONE_REGEX, { message: "Phone must be in E.164 format, e.g. +919876543210" })
  phone: string;

  @IsIn(["CUSTOMER", "DELIVERY_PARTNER"])
  role: "CUSTOMER" | "DELIVERY_PARTNER";
}

class VerifyOtpDto {
  @Matches(PHONE_REGEX)
  phone: string;

  @IsIn(["CUSTOMER", "DELIVERY_PARTNER"])
  role: "CUSTOMER" | "DELIVERY_PARTNER";

  @Matches(/^[0-9]{6}$/, { message: "OTP must be 6 digits" })
  otp: string;

  @IsOptional()
  @IsString()
  name?: string;
}

class AdminLoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsOptional()
  @Matches(/^[0-9]{6}$/)
  totpCode?: string;
}

class VerifyMfaDto {
  @Matches(/^[0-9]{6}$/)
  totpCode: string;
}

class DeviceTokenDto {
  @IsString()
  fcmToken: string;

  @IsIn(["ANDROID", "IOS", "WEB"])
  platform: "ANDROID" | "IOS" | "WEB";
}

@Injectable()
export class AuthService {
  private readonly cfg = loadConfig();

  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly notifications: NotificationsService,
  ) {}

  async requestOtp(dto: RequestOtpDto) {
    // Delivery partners must be provisioned by an Admin first.
    if (dto.role === "DELIVERY_PARTNER") {
      const existing = await this.db.query(
        `SELECT id, is_active FROM users WHERE phone = $1 AND role = 'DELIVERY_PARTNER'`,
        [dto.phone],
      );
      if (!existing.rows[0] || !existing.rows[0].is_active) {
        throw new ForbiddenException("Delivery partner account not found or inactive");
      }
    }

    const rateKey = `otp:rate:${dto.role}:${dto.phone}`;
    const count = await this.redis.incrWithTtl(rateKey, 3600);
    if (count > 5) {
      throw new HttpException("Too many OTP requests. Try again in an hour.", HttpStatus.TOO_MANY_REQUESTS);
    }

    const cooldownKey = `otp:cooldown:${dto.role}:${dto.phone}`;
    if (await this.redis.get(cooldownKey)) {
      throw new HttpException("Please wait 30 seconds before requesting another OTP.", HttpStatus.TOO_MANY_REQUESTS);
    }

    const otp = generateNumericOtp(6);
    const otpHash = hmacSha256Hex(`${dto.role}:${dto.phone}:${otp}`, this.cfg.otpHmacSecret);

    await this.redis.setEx(`otp:code:${dto.role}:${dto.phone}`, 300, otpHash);
    await this.redis.setEx(`otp:tries:${dto.role}:${dto.phone}`, 300, "0");
    await this.redis.setEx(cooldownKey, 30, "1");

    await this.notifications.sendSmsOtp(dto.phone, otp);
    return {
      sent: true,
      expiresInSeconds: 300,
      ...(this.cfg.nodeEnv !== "production" && this.cfg.smsProvider === "console"
        ? { devOtp: otp }
        : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const codeKey = `otp:code:${dto.role}:${dto.phone}`;
    const triesKey = `otp:tries:${dto.role}:${dto.phone}`;

    const storedHash = await this.redis.get(codeKey);
    if (!storedHash) {
      throw new UnauthorizedException("OTP expired or not requested");
    }

    const tries = await this.redis.incrWithTtl(triesKey, 300);
    if (tries > 5) {
      await this.redis.del(codeKey);
      throw new UnauthorizedException("Too many incorrect attempts. Request a new OTP.");
    }

    const providedHash = hmacSha256Hex(`${dto.role}:${dto.phone}:${dto.otp}`, this.cfg.otpHmacSecret);
    if (!timingSafeEqualHex(storedHash, providedHash)) {
      throw new UnauthorizedException("Invalid OTP");
    }

    await this.redis.del(codeKey);
    await this.redis.del(triesKey);

    let userRes = await this.db.query<AuthUser & { is_active: boolean }>(
      `SELECT id, role, name, phone, email, is_active FROM users WHERE phone = $1`,
      [dto.phone],
    );
    let user = userRes.rows[0];

    if (user && user.role !== dto.role) {
      throw new ForbiddenException("Phone number is registered under a different role");
    }
    if (user && !user.is_active) {
      throw new ForbiddenException("Account is disabled");
    }

    if (!user) {
      if (dto.role === "DELIVERY_PARTNER") {
        throw new ForbiddenException("Delivery partner account must be created by Admin");
      }
      const created = await this.db.query<AuthUser>(
        `INSERT INTO users (role, name, phone, last_login_at)
         VALUES ('CUSTOMER', $1, $2, NOW())
         RETURNING id, role, name, phone, email`,
        [dto.name?.trim() || "Green Bells Customer", dto.phone],
      );
      user = { ...created.rows[0], is_active: true };
    } else {
      await this.db.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    }

    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role });
    return {
      accessToken,
      user: {
        id: user.id,
        role: user.role,
        name: user.name,
        phone: user.phone,
        email: user.email,
      },
    };
  }

  async adminLogin(dto: AdminLoginDto) {
    const res = await this.db.query<{
      id: string;
      role: "ADMIN";
      name: string;
      email: string;
      phone: string | null;
      password_hash: string;
      mfa_enabled: boolean;
      mfa_secret_enc: string | null;
      is_active: boolean;
    }>(
      `SELECT id, role, name, email, phone, password_hash, mfa_enabled, mfa_secret_enc, is_active
       FROM users WHERE LOWER(email) = LOWER($1) AND role = 'ADMIN'`,
      [dto.email],
    );
    const admin = res.rows[0];
    if (!admin || !admin.is_active) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const ok = await argon2.verify(admin.password_hash, dto.password);
    if (!ok) {
      throw new UnauthorizedException("Invalid credentials");
    }

    if (admin.mfa_enabled) {
      if (!dto.totpCode) {
        return { mfaRequired: true, accessToken: null };
      }
      if (!admin.mfa_secret_enc || !this.cfg.mfaEncryptionKeyHex) {
        throw new UnauthorizedException("Admin MFA configuration error");
      }
      const secret = decryptSecret(admin.mfa_secret_enc, this.cfg.mfaEncryptionKeyHex);
      const valid = authenticator.verify({ token: dto.totpCode, secret });
      if (!valid) {
        throw new UnauthorizedException("Invalid 2FA authenticator code");
      }
    }

    await this.db.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [admin.id]);
    const accessToken = await this.jwt.signAsync({ sub: admin.id, role: admin.role });
    return {
      mfaRequired: false,
      mfaSetupRecommended: !admin.mfa_enabled,
      accessToken,
      user: {
        id: admin.id,
        role: admin.role,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        mfaEnabled: admin.mfa_enabled,
      },
    };
  }

  async setupAdminMfa(user: AuthUser) {
    if (!this.cfg.mfaEncryptionKeyHex) {
      throw new BadRequestException("MFA_ENCRYPTION_KEY is not configured on the server");
    }
    const secret = authenticator.generateSecret();
    const enc = encryptSecret(secret, this.cfg.mfaEncryptionKeyHex);
    await this.db.query(`UPDATE users SET mfa_secret_enc = $1 WHERE id = $2`, [enc, user.id]);
    const otpauthUrl = authenticator.keyuri(user.email ?? user.id, "Green Bells Admin", secret);
    return { secret, otpauthUrl };
  }

  async enableAdminMfa(user: AuthUser, dto: VerifyMfaDto) {
    const res = await this.db.query<{ mfa_secret_enc: string | null }>(
      `SELECT mfa_secret_enc FROM users WHERE id = $1`,
      [user.id],
    );
    const enc = res.rows[0]?.mfa_secret_enc;
    if (!enc) throw new BadRequestException("Call /auth/admin/mfa/setup first");

    const secret = decryptSecret(enc, this.cfg.mfaEncryptionKeyHex);
    if (!authenticator.verify({ token: dto.totpCode, secret })) {
      throw new UnauthorizedException("Invalid 2FA code");
    }
    await this.db.query(`UPDATE users SET mfa_enabled = TRUE WHERE id = $1`, [user.id]);
    return { mfaEnabled: true };
  }

  async registerDeviceToken(user: AuthUser, dto: DeviceTokenDto) {
    await this.db.query(
      `INSERT INTO device_tokens (user_id, platform, fcm_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (fcm_token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = NOW()`,
      [user.id, dto.platform, dto.fcmToken],
    );
    return { registered: true };
  }
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("otp")
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto);
  }

  @Public()
  @Post("verify")
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }

  @Public()
  @Post("admin/login")
  adminLogin(@Body() dto: AdminLoginDto) {
    return this.auth.adminLogin(dto);
  }

  @Roles("ADMIN")
  @Post("admin/mfa/setup")
  setupMfa(@CurrentUser() user: AuthUser) {
    return this.auth.setupAdminMfa(user);
  }

  @Roles("ADMIN")
  @Post("admin/mfa/verify")
  verifyMfa(@CurrentUser() user: AuthUser, @Body() dto: VerifyMfaDto) {
    return this.auth.enableAdminMfa(user, dto);
  }

  @Post("device-token")
  registerDeviceToken(@CurrentUser() user: AuthUser, @Body() dto: DeviceTokenDto) {
    return this.auth.registerDeviceToken(user, dto);
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
