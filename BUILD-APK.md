# APK'yı GitHub Actions ile derleme (adım adım)

Bu depo, APK'yı **kendi bilgisayarında Android SDK kurmadan** üretmen için
hazırlanmış bir iş akışı içerir: `.github/workflows/build-apk.yml`.

Akış şunu yapar:

1. `npm ci` ile bağımlılıkları kurar
2. `npx tsc --noEmit` ile tip kontrolü + `npm test` ile **77 birim testini** çalıştırır
3. `npx expo prebuild --platform android` ile native Android projesini üretir
4. `./gradlew assembleRelease` ile imzalı (debug keystore) release APK derler
5. APK'yı **artifact** olarak yükler (ve `v*` tag'inde doğrudan **Release**'e ekler)

İlk derleme ~10–15 dakika sürer, sonrakiler önbellek sayesinde daha hızlıdır.

---

## 0. Gerekenler

- GitHub hesabı (ücretsiz plan yeterli)
- `crypto-app-project.zip` dosyası (bu paket)
- İsteğe bağlı: bilgisayarında `git` (yoksa 2. adımda web arayüzünü kullan)

---

## 1. ZIP'i aç ve depoyu oluştur

1. `crypto-app-project.zip` dosyasını bilgisayarına indir ve aç.
2. GitHub'da sağ üstteki **+ → New repository**.
3. İsim: `crypto-app` · **Private** veya **Public** (ikisi de olur) ·
   *"Add a README file"* işaretini **koymayın** (depo boş olsun).
4. **Create repository**.

---

## 2. Dosyaları yükle

### Yol A — git ile (en pratik)

```bash
cd crypto-app            # ZIP'ten çıkan klasör
git init
git add .
git commit -m "Offline cryptography learning app"
git branch -M main
git remote add origin https://github.com/<KULLANICI_ADIN>/crypto-app.git
git push -u origin main
```

> `.gitignore` sayesinde `node_modules/`, `android/`, `ios/` yüklenmez —
> bunları CI kendisi üretir. Bu normaldir.

### Yol B — GitHub web arayüzü ile (git kurmadan)

1. Depo sayfasında **Add file → Upload files** → ZIP'ten çıkan **tüm klasörleri
   ve dosyaları** sürükle-bırak (Chrome/Edge klasör sürüklemeyi destekler).
   `node_modules`, `android`, `ios` klasörlerini **yüklemeyin**.
2. **Commit changes**.
3. Gizli `.github` klasörü bazen yüklenmez. Kontrol et: depoda `.github` görünmüyorsa
   **Add file → Create new file** de, dosya adı olarak tam olarak şunu yaz:
   `.github/workflows/build-apk.yml` (yazarken `/` otomatik klasör oluşturur),
   içeriğine bu projedeki `.github/workflows/build-apk.yml` dosyasını yapıştır →
   **Commit changes**.

---

## 3. APK'yı derle

1. Depoda **Actions** sekmesine git. İlk açılışta *"I understand my workflows, go
   ahead and enable them"* düğmesine basabilirsin.
2. Sol listede **Build APK** iş akışını seç.
3. Sağda **Run workflow ▾ → Run workflow** (branch: `main`) → **Run workflow**.
   *(Depoya push yaptıysan zaten otomatik başlamıştır.)*
4. Çalışma iki işten oluşur: **Unit tests** (yaklaşık 1–2 dk) ve
   **Build release APK** (10–15 dk). Yeşil ✓ olana kadar bekle.

---

## 4. APK'yı indir ve telefona kur

1. Bitmiş çalışmaya tıkla → sayfanın altındaki **Artifacts** bölümü →
   **kriptografiya-apk** (zip olarak iner).
2. ZIP'i aç → içinde `Kriptografiya-<numara>.apk` var.
3. APK'yı telefona kopyala (USB, Google Drive, Telegram vb. — dosya tamamen
   çevrimdışı çalışır, uygulama internete hiç bağlanmaz).
4. Telefonda dosyaya dokun → *"Bilinmeyen kaynaklara izin ver"* /
   **Install anyway** → **Install**.

> İmza: release derlemesi varsayılan **debug keystore** ile imzalanır.
> Bu, kendi cihazına kurmak için yeterlidir; **Google Play'e yüklenemez.**
> Play için kendi keystore'unu üretip `android/app/build.gradle` içindeki
> `signingConfigs.release` bölümüne ekle (ya da EAS kullan).

---

## 5. (İsteğe bağlı) Giriş yapmadan indirilebilir link

Artifact indirmek GitHub oturumu ister. Oturum gerektirmeyen kalıcı bir link
istiyorsan **tag** ile derle:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Bu, iş akışını tetikler ve derleme bitince APK'yı **Releases** sayfasına ekler:

`https://github.com/<KULLANICI_ADIN>/crypto-app/releases` → doğrudan APK linki.

---

## 6. Sık karşılaşılan durumlar

| Durum | Çözüm |
|---|---|
| Actions sekmesi boş | `.github/workflows/build-apk.yml` depoda yok — 2. adımın B-3 maddesini uygula |
| `npm ci` hatası | `package-lock.json` yüklenmemiş olabilir; ZIP'teki dosyayı depoya ekle |
| Derleme 20+ dk sürüyor | Normal (ilk seferde Gradle + NDK indirir). `abi: arm64-v8a` seçili kalsın |
| APK "uygulama yüklenemedi" | Eski/başka imzalı sürüm kurulu olabilir; önce eski sürümü kaldır |
| APK çok büyük | `Run workflow` → `abi: arm64-v8a` seç (dört ABI'yi birlikte derlemez) |
| Sürüm numarası artırmak | `app.json` → `expo.version` ve `expo.android.versionCode` değerlerini artır, commit'le |
| Testler kırmızı | Artifact üretilmez (bilinçli): önce testleri düzelt. Yerelde `npm test` |

---

## 7. Yerelde derlemek istersen (alternatif)

```bash
# JDK 21 + Android SDK 36 (platform-tools, build-tools) gerekir
npm install
npx expo start            # geliştirme (Expo Go ile telefonda anında test)
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

EAS ile bulutta derlemek istersen:

```bash
npm i -g eas-cli && eas login
eas build -p android --profile preview    # APK üretir
```

---

## Ek: derlemeden hemen denemek için

`web-demo/index.html` aynı algoritmaların, çevirilerin ve ekranların tek dosyalık
çevrimdışı sürümüdür. Telefonda tarayıcıyla açabilir (dosyayı indirip "Birlikte aç →
Chrome"), böylece APK hazır olmadan uygulamanın tamamını deneyebilirsin.

---

# Quick guide (English)

1. Unzip `crypto-app-project.zip`, push it to a new GitHub repository
   (`git init && git add . && git commit -m init && git push`).
2. Make sure `.github/workflows/build-apk.yml` exists in the repo (hidden folder —
   if it is missing, create it through **Add file → Create new file**).
3. **Actions → Build APK → Run workflow**. The workflow runs `tsc`, the 77 Jest
   tests, `expo prebuild` and `gradlew assembleRelease`.
4. Download **Artifacts → kriptografiya-apk**, unzip, install `Kriptografiya-N.apk`.
5. For a public, login-free download link, push a tag (`git tag v1.0.0 && git push
   origin v1.0.0`) — the APK is attached to the GitHub Release.
6. The APK is signed with the debug keystore: perfect for testing on your own
   device, not for the Play Store.
