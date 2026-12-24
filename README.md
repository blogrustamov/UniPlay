<div align="center">

<img src="docs/logo.png" alt="UniPlay Logo" width="118" />

# UniPlay

**Windows va macOS uchun universal media player: istalgan video, rasm va musiqani bitta minimal dasturda oching.**

<p>
  <a href="https://github.com/blogrustamov/UniPlay/releases/latest">
    <img src="https://img.shields.io/badge/Versiya-v1.0.0-111113?style=for-the-badge" alt="Version" />
  </a>
  <a href="https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-macOS.dmg">
    <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-1C1C1E?style=for-the-badge&logo=apple&logoColor=white" alt="macOS Universal" />
  </a>
  <a href="https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-Setup.exe">
    <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Windows" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/Litsenziya-MIT-2A2A2E?style=for-the-badge" alt="MIT License" />
  </a>
</p>

<br />

<img src="docs/preview.png" alt="UniPlay video player ko‘rinishi" width="100%" />

</div>

---

## Yuklab olish (Windows va macOS)

Tizimingizga mos faylni tanlang va 1 bosishda yuklab oling (ichida FFmpeg dvigateli bor, alohida kodek kerak emas):

| Platforma | Fayl | Yuklab olish |
| :--- | :--- | :---: |
| **Windows 10 / 11 (Inno Setup 6 o‘rnatuvchi)** | `UniPlay-Setup.exe` | [**⬇️ Yuklab olish**](https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-Setup.exe) |
| **macOS (M1 / M2 / M3 / M4 va Intel Universal)** | `UniPlay-macOS.dmg` | [**⬇️ Yuklab olish**](https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-macOS.dmg) |

> Barcha versiyalar: [GitHub Releases sahifasi](https://github.com/blogrustamov/UniPlay/releases)

---

## Asosiy imkoniyatlar

<div align="center">
  <img src="docs/preview-modes.png" alt="UniPlay musiqa va rasm rejimlari" width="100%" />
</div>

<br />

- **Istalgan video format**: `MP4`, `MKV`, `AVI`, `MOV`, `WMV`, `FLV`, `WEBM`, `TS`, `M2TS`, `VOB`, `3GP`, `MPG`, `DIVX`, `RMVB`. Ichki **FFmpeg** dvigateli tufayli HEVC, MPEG-2, AC3 va DTS kodekli fayllarni ham avtomatik ochadi.
- **Istalgan rasm format**: `JPG`, `PNG`, `WEBP`, `GIF`, `AVIF`, `SVG`, `BMP`, `ICO`, shuningdek `HEIC/HEIF`, `TIFF`, `TGA`, `PSD` va kamera `RAW` (`DNG`, `CR2`, `NEF`, `ARW`). Silliq zoom, 90° burish, slayd-shou, filtrlar va pastki eskizlar (filmstrip).
- **Istalgan musiqa format**: `MP3`, `FLAC`, `WAV`, `M4A`, `AAC`, `OGG`, `OPUS`, `WMA`, `APE`, `AIFF`, `ALAC`, `AC3`, `DTS`. Jonli studiya spektr vizualizatori, 5-polosali ekvalayzer va albom muqovasi.
- **Pro boshqaruv**: 200% gacha ovoz kuchaytirish, tezlik (`0.25x` dan `4x` gacha), subtitrlar (`.srt`, `.vtt`, `.ass` va ichki subtitrlar), ko‘p ovozli yo‘laklar (audio track), Picture-in-Picture va PNG skrinshot.
- **Qulay foydalanish**: **O‘zbekcha / English / Русский** interfeys, Drag & Drop (fayl yoki papka tashlash) va papkadagi barcha fayllarni avtomatik pleylistga yuklash.

---

## O‘rnatish yo‘riqnomasi

<div align="center">
  <img src="docs/install-preview.png" alt="Windows va macOS o‘rnatish ko‘rinishi" width="100%" />
</div>

### Windows 10 / 11

1. [**UniPlay-Setup.exe**](https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-Setup.exe) faylini yuklab oling va oching.
2. Agar ko‘k SmartScreen ogohlantirishi chiqsa: **«More info» (Подробнее)** → **«Run anyway» (Выполнить в любом случае)** ni bosing.
3. **«Next»** → **«Install»** → **«Finish»** tugmasini bosing.
4. Endi video, rasm yoki musiqa fayllarini to‘g‘ridan-to‘g‘ri **UniPlay** orqali ochishingiz mumkin.

*(O‘chirish uchun: Windows Settings → Apps → UniPlay → Uninstall.)*

### macOS (Apple Silicon va Intel)

1. [**UniPlay-macOS.dmg**](https://github.com/blogrustamov/UniPlay/releases/latest/download/UniPlay-macOS.dmg) faylini yuklab oling va oching.
2. **`UniPlay.app`** ni **`Applications`** papkasiga tortib qo‘ying.
3. Birinchi marta ochganda Apple Gatekeeper ogohlantirishi chiqsa:
   - **System Settings → Privacy & Security** bo‘limining pastida **«Open Anyway»** ni bosing (yoki Terminal’da: `xattr -cr "/Applications/UniPlay.app"`).

---

## Klaviatura tugmalari

| Tugma | Vazifa |
| :---: | :--- |
| `Space` | Ijro / Pauza (rasmda slayd-shou) |
| `←` / `→` | 5 soniya oldinga / orqaga (rasmda keyingi / oldingi) |
| `↑` / `↓` | Ovoz balandligi (200% gacha) |
| `M` | Ovozni o‘chirish / yoqish |
| `F` | To‘liq ekran |
| `L` | Pleylistni ochish / yopish |
| `I` | Fayl texnik ma’lumotlari |
| `+` / `-` / `R` | Rasmni kattalashtirish, kichiklashtirish va 90° burish |
| `S` | Video kadrini PNG skrinshot qilish |
| `Ctrl` / `Cmd` + `O` | Fayl ochish |

---

## Manba koddan yig‘ish (Dasturchilar uchun)

```bash
# Kutubxonalarni o'rnatish
npm install

# Ikonlarni yaratish va dasturni ishga tushirish
npm run icons
npm start

# Universal media dvigatelini test qilish
npm run test:media
```

**Windows (Inno Setup 6 bilan rasmiy o‘rnatuvchi):**
```powershell
npm run build:win:dir
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" build\installer.iss
```

**macOS (Universal arm64 + x64 `.dmg`):**
```bash
npm run build:mac
```
