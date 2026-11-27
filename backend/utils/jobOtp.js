import crypto from 'crypto';

export const JOB_OTP_TTL_MS = 10 * 60 * 1000;        // 10 minutes
export const JOB_OTP_COOLDOWN_MS = 60 * 1000;        // 60 seconds
export const JOB_OTP_MAX_ATTEMPTS = 5;               // max 5 incorrect attempts

function getEncryptionKey() {
  const secret = process.env.OTP_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('OTP_ENCRYPTION_KEY or JWT_SECRET must be configured in environment variables.');
  }
  return crypto.createHash('sha256').update(String(secret)).digest();
}

export function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashJobOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

export function verifyJobOtpHash(candidateOtp, storedHash) {
  if (!candidateOtp || !storedHash) return false;
  const given = Buffer.from(hashJobOtp(candidateOtp), 'utf8');
  const stored = Buffer.from(String(storedHash), 'utf8');
  if (given.length !== stored.length) return false;
  return crypto.timingSafeEqual(given, stored);
}

export function encryptOtpForNotification(otp) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(otp), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptOtpFromNotification(ciphertext) {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivB64, 'base64')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function getCooldownRemainingSeconds(issuedAt, now = new Date()) {
  if (!issuedAt) return 0;
  const elapsed = now.getTime() - new Date(issuedAt).getTime();
  if (elapsed >= JOB_OTP_COOLDOWN_MS) return 0;
  return Math.ceil((JOB_OTP_COOLDOWN_MS - elapsed) / 1000);
}

