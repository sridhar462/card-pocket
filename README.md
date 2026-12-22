# Card Pocket

Keeps the barcodes and QR codes of your store and library cards on your phone. Works without internet. No account, no server.

## Put it on your phones

You need a free GitHub account and a computer once.

1. Install GitHub Desktop (desktop.github.com) and sign in.
2. Choose **File > Add local repository**, pick this folder, and accept the offer to create a repository. Commit the files.
3. Choose **Publish repository**. For the iPhone steps, untick "Keep this code private". Your cards are never part of the code.
4. On github.com open the repository, then **Settings > Pages**, and set **Source** to **GitHub Actions**.
5. Open the **Actions** tab, choose **Build Card Pocket**, then **Run workflow**.

**Android:** when the build is done, open the repository's **Releases** page on the phone, tap `card-pocket.apk`, and allow the install when asked.

**iPhone:** open the Pages address (shown under Settings > Pages) in Safari, tap **Share**, then **Add to Home Screen**. Always open it from that icon: Safari and the icon keep separate cards.

## Share cards or move to a new phone

**Import / export** lets you tick cards, then send them as a message, a QR code or copied text. The other person needs Card Pocket and picks which cards to keep.

## App stores

- Google Play: needs a Play Console account, your own signing key and an app ID that is yours. Change `be.cardpocket.app` in `capacitor.config.json` and in `android/` and `ios/`.
- App Store: needs a Mac with Xcode and an Apple Developer membership. Run `npm ci && npx cap sync ios`, then `npx cap open ios`.

## Change the app

- `www/index.html`: screens and colours
- `www/app.js`: what the buttons do, and storage
- `www/codes.js`: supported kinds of code

After changing anything in `www`, raise the number in `www/sw.js`, so iPhones pick up the new version.

`npm ci && npm test` draws every supported kind of code, scans it and checks the result.

## Not for

Payment cards, contactless-only cards, and shop apps whose code changes every few minutes.

## Libraries used

bwip-js (MIT), zxing-wasm (MIT), zxing-cpp (Apache 2.0), Capacitor (MIT), Gabarito font (OFL).
