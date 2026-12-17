
const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  const rawKey = process.env.ROOM_CREDENTIALS_ENCRYPTION_KEY || '';

  if (!/^[a-fA-F0-9]{64}$/.test(rawKey)) {
    throw new Error(
      'ROOM_CREDENTIALS_ENCRYPTION_KEY must be a 64-character hexadecimal key (32 bytes).'
    );
  }

  return Buffer.from(rawKey, 'hex');
}

function encryptRoomValue(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error('Room credential cannot be empty.');
  }

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    ALGORITHM,
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(String(value), 'utf8'),
    cipher.final()
  ]);

  const authTag = cipher.getAuthTag();

  return [
    'v1',
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex')
  ].join(':');
}

function decryptRoomValue(payload) {
  if (!payload) {
    return null;
  }

  const [version, ivHex, authTagHex, encryptedHex] =
    String(payload).split(':');

  if (
    version !== 'v1' ||
    !ivHex ||
    !authTagHex ||
    !encryptedHex
  ) {
    throw new Error('Stored room credentials have an invalid format.');
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );

  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, 'hex')),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
}

module.exports = {
  encryptRoomValue,
  decryptRoomValue
};
