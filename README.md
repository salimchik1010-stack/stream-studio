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

- YouTube hisobini to‘liq OAuth orqali "login" qilish (Google hisobga kirish oynasi) uchun
  Google Cloud’da o‘zingizning API Client ID’ingiz kerak bo‘ladi — bu alohida sozlash talab
  qiladi. Hozirgi versiya YouTube Studio’dan olinadigan **Stream Key** orqali ishlaydi, bu —
  OBS va shunga o‘xshash dasturlar ham ishlatadigan, eng oddiy va ishonchli usul.
- Tarmoq tezligi past bo‘lsa, `server.js` ichidagi `-b:v` (bitrate) qiymatini pasaytiring.
