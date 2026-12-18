/** Vrai si la page s’ouvre dans le navigateur d’une autre application (messagerie, lecteur de QR code). */
export function estNavigateurIntegre(ua: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|WhatsApp|Snapchat|TikTok|musical_ly|GSA\/|; wv\)|Messenger|Twitter|LinkedInApp|Telegram|KAKAOTALK|NAVER\(inapp/i.test(ua);
}
