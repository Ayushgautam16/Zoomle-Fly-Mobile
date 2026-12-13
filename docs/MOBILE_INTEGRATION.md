# Zoomle Fly — Mobile Repository Integration Guide (`Zoomle-Fly-Mobile`)

**Document Status**: Phase 1 Repository Pointer & Engineering Guide  
**Canonical Backend Specifications**:
- [MOBILE_INTEGRATION_GUIDE.md](../../Zoomle-Fly-Backend/docs/MOBILE_INTEGRATION_GUIDE.md)
- [OPENAPI_SPEC.yaml](../../Zoomle-Fly-Backend/docs/OPENAPI_SPEC.yaml)
- [UI_DESIGN_SYSTEM_AND_SCREEN_INVENTORY.md](../../Zoomle-Fly-Backend/docs/UI_DESIGN_SYSTEM_AND_SCREEN_INVENTORY.md)
- [ADMOB_INTEGRATION.md](../../Zoomle-Fly-Backend/docs/ADMOB_INTEGRATION.md)
- [GOOGLE_PLAY_BILLING_INTEGRATION.md](../../Zoomle-Fly-Backend/docs/GOOGLE_PLAY_BILLING_INTEGRATION.md)
- [APPLE_STOREKIT_INTEGRATION.md](../../Zoomle-Fly-Backend/docs/APPLE_STOREKIT_INTEGRATION.md)

---

## 1. Stack & Mandatory Custom Dev Client (`expo-dev-client`)

- **Target Runtime**: **Expo SDK 58** (`React Native 0.88.x`, `React 19.3.0`, New Architecture enabled), **Expo Router**, **NativeWind**, **TanStack Query**, **Zustand**, TypeScript strict.
- **Proposed Package / Bundle ID**: `com.zoomlefly.app` *(lock prior to Phase 3 Firebase/IAP setup)*.
- **Expo Go Unsupported**: Because `react-native-google-mobile-ads`, `expo-iap` (Play Billing v9.1+ / StoreKit 2), and native background/biometric modules require custom native Kotlin/Swift code, **Expo Go MUST NOT be used**.
- **Build & Run Commands** (requires `JDK 17` + Android SDK 36 for Android; full `Xcode` + `CocoaPods` for iOS):
  - Cloud dev build: `eas build --profile development --platform android|ios`
  - Local native build: `npx expo run:android` / `npx expo run:ios`

---

## 2. Secure Auth, `expo-secure-store` & API Client Workflow

1. **Token Storage (`src/security/`)**:
   - Store `refreshToken` and `deviceId` exclusively in **`expo-secure-store`** (iOS Keychain `WHEN_UNLOCKED_THIS_DEVICE_ONLY` / Android Keystore).
   - Keep short-lived `accessToken` (`15 min`, `aud: "zoomlefly-mobile"`) in memory/Zustand only — **never** write tokens or Messaging Lock PINs to `AsyncStorage`.
2. **OpenAPI Client & Single-Flight Refresh (`src/services/api/`)**:
   - Align DTOs and endpoint signatures with `../Zoomle-Fly-Backend/docs/OPENAPI_SPEC.yaml`.
   - Attach UUIDv4 `Idempotency-Key` on mutating requests (`POST /payments/*`, `POST /subscriptions/iap/verify`, `POST /events/*/register`, `POST /challenges/*/submit`, `POST /conversations/*/messages`, `POST /admob/reward-sessions`).
   - Intercept `401 TOKEN_EXPIRED` with a single-flight mutex around `POST /api/v1/auth/refresh`, retry queued requests on success, or purge `expo-secure-store` and navigate to `/(auth)` on refresh failure/reuse revocation.
3. **Zero Bundle Secrets**: Only `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL`, and public AdMob App IDs belong in `EXPO_PUBLIC_*`; never bundle gateway, AI, or SSV secrets.

---

## 3. Google AdMob (`react-native-google-mobile-ads`) — UMP, ATT & SSV

1. **Startup Consent Sequence (Mandatory Order)**:
   - Run Google UMP (`AdsConsent.requestInfoUpdate()` -> `AdsConsent.showForm()` if required).
   - On iOS, request App Tracking Transparency (`expo-tracking-transparency`) **after** UMP if undetermined; if denied, configure `requestNonPersonalizedAdsOnly: true`.
   - Call `mobileAds().initialize()`. Use official Google Test Ad Unit IDs in dev/staging; swap to client production IDs only in release profiles.
2. **Remote Configuration (`GET /api/v1/ads/config`)**:
   - Sync on launch and foreground resume (`AppState === 'active'`) to retrieve placement toggles, Feed Native indices (`5` and `10`), Reels Interstitial threshold (`210s`), Rewarded tiers (`2/3/5 ads -> 10/20/30 min`), and user's `isPremium` / `adFreeUntil`.
3. **Placements**:
   - **Feed Native**: Positions `5` and `10` (suppressed when `isPremium === true`).
   - **Reels Interstitial**: Active foreground playback timer counting only while Reels screen is focused, video playing, and `AppState === 'active'` (~`210s` default); suppressed if `isPremium || Date.now() < adFreeUntil`.
   - **Adaptive Top Banner**: `ANCHORED_ADAPTIVE_BANNER` inside safe area on eligible screens (excluded on Reels & 1:1 Chat; suppressed for Premium).
   - **Rewarded Ad-Free Reels (Mandatory SSV)**:
     1. Create session via `POST /api/v1/admob/reward-sessions` to obtain `sessionId`.
     2. Pass `serverSideVerificationOptions: { userId, customData }` to `RewardedAd`.
     3. Never grant ad-free locally on `EARNED_REWARD` alone — poll/subscribe `GET /api/v1/ads/config` (or reward status) until backend verifies Google's ECDSA P-256 callback at `GET /api/v1/admob/ssv/callback` and updates `adFreeUntil`.

---

## 4. Mobile IAP (`expo-iap`: Play Billing v9.1+ & StoreKit 2)

1. **Strict Store Policy Compliance**: All in-app digital subscriptions (`zoomle_premium_monthly`, `zoomle_premium_yearly`) unlocked inside the Android/iOS mobile apps **MUST** go through `expo-iap`. Do **NOT** render external Razorpay, Cashfree, eSewa, or Khalti checkout buttons for mobile app subscriptions.
2. **Verification Flow**:
   - Fetch plan catalog from `GET /api/v1/subscriptions/plans`.
   - Initiate purchase via `expo-iap`; submit Android `purchaseToken` or iOS StoreKit 2 JWS transaction to `POST /api/v1/subscriptions/iap/verify` with `Idempotency-Key`.
   - Call `finishTransaction` **only after** the backend responds `200 OK` with verified entitlement.
   - Include a clear **Restore Purchases** action on `SUB01` alongside auto-renewal terms, Privacy Policy, and Terms of Service links.

---

## 5. Socket.IO 1:1 Messaging, Messaging Lock & Media

- **Socket.IO**: Connect to `EXPO_PUBLIC_WS_URL` with `{ auth: { token }, transports: ['websocket'] }`. On reconnect, rejoin active 1:1 conversation room and fetch missed messages via `GET /api/v1/conversations/:id/messages?after=...`. Use deterministic `clientMessageId` on every send.
- **Messaging Lock**: Support server-synced PIN (`PUT /api/v1/conversations/:id/lock` / user lock settings) plus optional local biometric unlock (`expo-local-authentication` + `expo-secure-store`). App backgrounding (`AppState !== 'active'`) immediately re-locks protected chat views.
- **Video & Media (`expo-video`)**: Upload direct-to-R2 via `POST /api/v1/media/presign` -> `PUT` -> `POST /api/v1/media/complete`. Use `expo-video` for HLS `.m3u8` Reels/Long Video playback, keeping at most 1 active Reels player + 2 preloaded URLs and disposing offscreen players to stay `< 320 MB` RSS.

---

## 6. Dual-Theme Stitch Parity & Localization (`en` / `hi` / `ne`)

- **Theme Tokens (`src/config/theme.ts` & NativeWind)**: Switch dynamically (`System` | `Light` | `Dark`) matching Stitch Project `7090709111570468803`:
  - **Light**: Canvas `#F6F8FB`, Surface `#FFFFFF`, Subtle `#F2F4F7`, Primary `#1756D1`, Selected `#EAF1FF`, Text `#111827`/`#526175`, Hairline `#E3E8EF`.
  - **Dark**: Canvas `#0F1419`, Surface `#161D26`, Elevated `#1E2733`, Primary `#3B82F6`, Selected `#172554`, Text `#F7F9FC`/`#94A3B8`, Hairline `#273244`.
- **Fonts & Layout**: Bundle `Inter` + `Noto Sans Devanagari` via `expo-font` on splash (`E01`); enforce `4px` grid, `>= 48px` touch targets, `0px` corner radius on all media containers, Lucide icons, and zero gradients, glassmorphism, or fake verified badges.
- **Scope Exclusions**: Do NOT implement `CR01–CR04` creator payout screens, group chat, audio/video calling, or local business marketplace screens.
