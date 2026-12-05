import CryptoJS from 'crypto-js';

const ENCRYPTION_KEY = import.meta.env.VITE_QR_ENCRYPTION_KEY || 'sandbox-qr-key';

export interface QRTokenPayload {
  deviceCode: string;
  pin: string;
  expiresAt: string;
  tokenId: string;
}

export const encryptQRData = (payload: QRTokenPayload): string => {
  const jsonString = JSON.stringify(payload);
  const encrypted = CryptoJS.AES.encrypt(jsonString, ENCRYPTION_KEY).toString();
  return encrypted;
};

export const decryptQRData = (encryptedData: string): QRTokenPayload | null => {
  try {
    const decrypted = CryptoJS.AES.decrypt(encryptedData, ENCRYPTION_KEY);
    const jsonString = decrypted.toString(CryptoJS.enc.Utf8);
    return JSON.parse(jsonString);
  } catch (error) {
    console.error('Failed to decrypt QR data:', error);
    return null;
  }
};

export const isTokenExpired = (expiresAt: string): boolean => {
  return new Date(expiresAt) < new Date();
};
