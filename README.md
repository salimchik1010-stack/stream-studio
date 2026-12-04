# Stream Studio

Ekran + old kamera (1080p) + ovoz + YouTube Live — brauzerdan to‘g‘ridan-to‘g‘ri efir.

## Nega Claude artifact emas

Brauzerda ekran va kamerani ushlash (`getDisplayMedia` / `getUserMedia`) va haqiqiy RTMP uzatish faqat
o‘zingizning kompyuteringizda, o‘zingiz ishga tushirgan serverda ishlaydi — Claude ichidagi
artifact (ko‘rinadigan sahifa) bunday ruxsatlarni bermaydi. Shuning uchun bu loyiha fayllar
ko‘rinishida tayyorlandi: uni o‘z kompyuteringizda ishga tushirasiz.

## O‘rnatish

1. Node.js (18+) o‘rnatilgan bo‘lishi kerak.
2. `ffmpeg` o‘rnatilgan va PATH ichida bo‘lishi kerak (Windows: ffmpeg.org dan yuklab, PATH ga qo‘shing;
   Mac: `brew install ffmpeg`; Linux: `sudo apt install ffmpeg`).
3. Terminalda loyihani oching:
   ```
   npm install
   npm start
   ```
4. Brauzerda oching: `http://localhost:3000`

## Foydalanish — 4 shart

1. **Ekran** — "Ekranni ulash" tugmasi, qaysi oynani/ekranni ulashishni tanlaysiz.
2. **Kamera** — "Kamerani ulash", old kamera 1080p so‘raladi (qurilma qo‘llab-quvvatlasa).
3. **Ovoz** — "Ovozni ulash", mikrofon ruxsatini bering.
4. **YouTube** — YouTube Studio → "Jonli efir boshlash" (Go Live) sahifasidan **Stream Key**ni
   nusxalab, maydonga joylashtiring, so‘ng "Hisobni ulash".

Hamma 4 shart bajarilgandan keyingina pastdagi katta **LIVE BOSHLASH** tugmasi ishga tayyor
bo‘ladi. Agar ulardan biri yetishmasa, tugmani bosganingizda qaysi shart qolgani ekranning
pastida yoziladi (masalan: "Qolgan shart: 3-Ovoz, 4-YouTube hisob").

## Eslatma

- **Google bilan kirish (OAuth)** — Stream Key ni qo‘lda nusxalamasdan, "Google bilan kirish"
  tugmasi orqali YouTube kanalingizga ulanasiz; LIVE bosilganda efir va kalit avtomatik yaratiladi.
  Buning uchun bir martalik sozlash kerak:
  1. https://console.cloud.google.com → yangi loyiha → **APIs & Services → Library** → "YouTube Data API v3" ni yoqing.
  2. **OAuth consent screen** → External → o‘zingizning Gmail’ingizni **Test users** ga qo‘shing.
  3. **Credentials → Create credentials → OAuth client ID → Web application**.
     Authorized redirect URI: `http://localhost:3000/auth/callback`
  4. Serverni shunday ishga tushiring:
     ```
     GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... npm start
     ```
     (Boshqa manzilda ishlatsangiz, `PUBLIC_URL=https://sizning-domen` ham bering va redirect URI ni mos qiling.)
  5. Kanalingizda Live yoqilgan bo‘lishi kerak (YouTube Studio → Go Live; birinchi marta 24 soatgacha kutish mumkin).
  Stream Key bilan ulanish usuli ham saqlangan ("yoki Stream Key bilan").
- Tarmoq tezligi past bo‘lsa, `server.js` ichidagi `-b:v` (bitrate) qiymatini pasaytiring.
