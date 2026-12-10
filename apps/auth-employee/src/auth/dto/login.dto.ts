import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Credential messages in Bahasa Indonesia, matching the error envelope (US-1.3). */
export const LOGIN_MESSAGES = {
  identifierRequired: 'identifier harus diisi',
  identifierTooShort: 'identifier minimal 3 karakter',
  identifierTooLong: 'identifier maksimal 150 karakter',
  passwordRequired: 'password harus diisi',
  passwordTooShort: 'password minimal 8 karakter',
  passwordTooLong: 'password maksimal 72 karakter',
  invalidCredentials: 'Email atau password salah',
  accountInactive: 'Akun Anda tidak aktif. Hubungi HRD.',
  tooManyAttempts: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.',
  employeeMissing:
    'Data karyawan tidak ditemukan. Hubungi HRD untuk memperbaiki akun Anda.',
} as const;

export class LoginDto {
  @ApiProperty({
    example: 'budi@dexa.co.id',
    description: 'Login identifier: the e-mail stored on the user account.',
    minLength: 3,
    maxLength: 150,
  })
  @IsString({ message: LOGIN_MESSAGES.identifierRequired })
  @MinLength(3, { message: LOGIN_MESSAGES.identifierTooShort })
  @MaxLength(150, { message: LOGIN_MESSAGES.identifierTooLong })
  identifier!: string;

  @ApiProperty({
    example: 'Rahasia#2026',
    description:
      'Account password. Compared with bcrypt against the stored hash; the raw value is never logged or stored.',
    minLength: 8,
    maxLength: 72,
  })
  @IsString({ message: LOGIN_MESSAGES.passwordRequired })
  @MinLength(8, { message: LOGIN_MESSAGES.passwordTooShort })
  @MaxLength(72, { message: LOGIN_MESSAGES.passwordTooLong })
  password!: string;
}
