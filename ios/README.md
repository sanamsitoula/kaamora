# KaamSathi for iOS

The customer and student app. Swift 6, SwiftUI, iOS 17 or later, no third-party packages.
Business accounts use the website and see a screen that says so.

**Status: never compiled.** The source was written on a Windows PC without a Swift compiler.
Expect to fix some build errors the first time you open it on a Mac.

## Run it on a Mac

You need Xcode 16 or later and [Homebrew](https://brew.sh).

```bash
brew install xcodegen
cd ios
xcodegen generate
open KaamSathi.xcodeproj
```

Choose an iPhone simulator and press Cmd+R to run, or Cmd+U to run the tests. From a terminal:

```bash
xcodebuild test -project KaamSathi.xcodeproj -scheme KaamSathi \
  -destination 'platform=iOS Simulator,name=iPhone 16'
```

If that simulator is missing, pick a name from `xcrun simctl list devices available`.

`KaamSathi.xcodeproj` is generated and not in git. Run `xcodegen generate` again after you add,
move or delete a file, or change `project.yml`.

## API address

| Build | File | Default |
|---|---|---|
| Debug | `Config/Debug.xcconfig` | `http://localhost:8000/api/v1/` |
| Release | `Config/Release.xcconfig` | a placeholder; set your HTTPS address before archiving |

- `//` starts a comment in an xcconfig file. Write `https:/$()/host/api/v1/`, with `$()` between
  the slashes, and end the address with a slash.
- In the simulator, `localhost` is the Mac itself. If the API runs on another machine, or you use a
  real iPhone, create `Config/Local.xcconfig` (ignored by git) with that machine's name, for example
  `API_BASE_URL = http:/$()/my-server.local:8000/api/v1/`. The API must listen on the network and
  allow that host name.
- Only the Debug build may use plain HTTP, and only on the local network. A Release build shows a
  "not set up" screen instead of starting with an address that is not HTTPS.

A real iPhone also needs your team under Signing & Capabilities. To keep it after regenerating,
add `DEVELOPMENT_TEAM = ABCDE12345` to `Config/Local.xcconfig`. That covers Debug only; for an
archive, add it to `Config/Release.xcconfig`.

## Layout

| Folder | Contents |
|---|---|
| `KaamSathi/App` | Start-up, dependencies, session, version check, choice of screens by role |
| `KaamSathi/Core` | Networking, sign-in and tokens, money and time formatting, services |
| `KaamSathi/Models` | The API's data types, matching `docs/openapi.yaml` |
| `KaamSathi/Features` | One folder per area, with views and their `@Observable` models |
| `KaamSathi/DesignSystem` | Colours, the work ticket, buttons, loading and error views |
| `KaamSathiTests` | Unit tests; a `URLProtocol` stub stands in for the server |

## Security

- The refresh token is only in the Keychain, on this device only and readable only while unlocked.
  The access token is only in memory.
- Refresh tokens rotate. `TokenManager` shares one refresh between concurrent requests and stores
  the new token before anything uses it. It asks iOS for background time, so leaving the app
  does not lose a new token. A call from an earlier session is never repeated in a later one.
- Requests use an ephemeral session with no disk cache and no cookies, refuse redirects, and send
  the access token only to the API address.
- Sign-in, verification and student profile screens are covered when the app is not active, so the
  app switcher does not show codes or documents. The system photo and file pickers are not covered.
- Photos are redrawn as JPEG before upload, which removes location data. PDFs are not
  accepted.
- The app writes no logs.

## Offline and slow connections

Requests time out after 30 seconds without data, and uploads after 120. Offline has its own message,
and every screen offers a retry. When a refresh fails, what is already loaded stays on screen. Nothing
is saved for offline use.

## Server features to know about

- New bookings carry an `Idempotency-Key`, one per filled-in form, so a retry cannot book twice.
  Changing the form after a lost answer gives a 409, and the app points to the bookings list.
- `GET /app-version/` drives the "Update KaamSathi" screen and the privacy policy link. If the call
  fails, the app carries on without them.
- `POST /me/delete/` is behind "Delete account" for customers, students and businesses.

The version check compares `MARKETING_VERSION` in `project.yml`, which must be `MAJOR.MINOR.PATCH`.

## Crash reports

There is no crash reporting service in the app. Crashes from TestFlight and App Store users who share
analytics appear in Xcode under Window > Organizer > Crashes. Release builds produce the dSYM files
that make those reports readable. Keep "Upload your app's symbols" on when you upload an archive.

## Before the App Store

- Set the Release API address and your signing team.
- Have a live privacy policy address on the server, and check that `POST /me/delete/` works. Apple
  requires both.
- Replace the placeholder icon in `Resources/Assets.xcassets/AppIcon.appiconset`.
- Check `PrivacyInfo.xcprivacy` against your privacy policy.
- Test on a real iPhone, including the camera roll, SMS code autofill and the app switcher.

## Continuous integration

`.github/workflows/ios.yml` at the repository root builds and tests on a macOS runner without signing.
