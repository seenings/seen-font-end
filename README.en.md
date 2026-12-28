# seen-font-end Frontend Project

> **Produced by 池老师** — Mobile web frontend of the "转觅" (SEEN) social app: Vue 3 + TypeScript + Vite + Vant 4, delivered as a PWA so that adding it to the home screen gives a native-like full-screen app experience.

[简体中文](README.md) | English

> **Document convention**: This file and [README.md](README.md) are bilingual counterparts. Section numbers, paragraphs, table rows, and links correspond one-to-one; whenever either file is changed, the other must be updated in sync. This file is the project introduction only — for environment setup, development, build, and release commands see [HELP.md](HELP.md).

## 1 Project Overview

| Attribute | Content |
|---|---|
| Product | Mobile client of the "转觅" (SEEN) social app |
| Coordinates | `seen-font-end` (also the npm package name) |
| Current version | Taken from the `version` field of [package.json](package.json) (written from the `SEEN_VERSION` environment variable; this document no longer hard-codes a version number) |
| Tech stack | Vue 3 + TypeScript + Vite + Vant 4 + Vue Router + vite-plugin-pages |
| Runtime form | Mobile browser H5 / PWA (`manifest.webmanifest`, `display: standalone`, `orientation: portrait`) |
| Online address | <https://seenings.github.io/seen-font-end/> |
| Companion project | Backend [seen-backend](../seen-backend/README.en.md) |
| Author | 池老师 |

## 2 Feature Modules

Page directories map one-to-one to URLs (`vite-plugin-pages` generates routes from the `src/main/vue/views` directory):

| Directory | Pages | Description |
|---|---|---|
| `consumer/index` | WelcomePage / LoginPage / BasicInfo / PageNotFound | Welcome page, login page, basic info, 404 |
| `consumer/first` | MainSwipe / ChatList / SettingPage | Home (swipe left/right through recommended users), chat list, settings (bottom three-tab navigation) |
| `consumer/chat` | ChatWindow | Chat window supporting text / image / voice / video messages; while typing, the draft is throttled and pushed to the peer in real time over SSE `typing` events, and the peer's draft text is shown live above the input bar (auto-hidden on expiry, clearing or new message arrival); the "Interpret" entry appears once enabled in Settings, and new messages automatically trigger classical-quotation interpretation of the recent dialogue; messages render in three states: loading placeholder / load failed / unrecognized; the `consumer/first` settings page hosts the interpretation switch and privacy agreement consent |
| `consumer/introduce` | PersonIntroduce / EditPersonIntroduce / EditTag / EditUserPhoto | View and edit personal introduction, edit tags, edit photos |
| `consumer/info` | EditBasicInformation | Edit basic profile (the company field popup includes a company-name suggestion dropdown and entry reporting) |
| `consumer/friend` | SendUserInfo / RecUserInfo | Send / receive friend information |
| `consumer/sys` | AboutSeen / PrivacySecurity | About 转觅; Privacy & Security (two parallel Markdown agreement entries: the Privacy Protection Guide and the Dialogue Interpretation Privacy Agreement) |

## 3 Project Structure

| Path | Description |
|---|---|
| `src/main/ts/config` | Environment and API configuration (`config/sys/env`, `config/sys/ajax`) |
| `src/main/ts/http` | Request wrapper (`seen-axios.ts` with shared interceptors) and API definitions |
| `src/main/ts/model` | Data model enums and types (chat messages, friends, photos, schools, etc.) |
| `src/main/ts/router` | Router instance, `PathEnum` path constants, `SeenRouterUtils` navigation helpers |
| `src/main/ts/service` | Business service layer (login, photos, etc.) |
| `src/main/ts/context` | Browser capability wrappers (`navigator-util.ts`: clipboard write) |
| `src/main/ts/util` | Utility helpers (including the viewport size hook `useViewportSize` and the page loading coordinator `consumer/page-loading.ts`) |
| `src/main/vue/views` | Pages (directory = route) |
| `src/main/vue/components` | Shared components (bottom tab bar, back button, uploaders, global skeleton `consumer/SeenPageSkeleton.vue`, etc.) |
| `src/main/css/assets` | Global styles: `style.css` color variables / utility classes / viewport lock / page transitions and press feedback / empty states, `base.css` component library variables |
| `public` | Static assets: `icon` icons, `img` images, `manifest.webmanifest` |
| `test` | Standalone test page entries (test page, multi-photo upload, IndexedDB photo title, photo cache); entry scripts live in `src/main/ts/test` |
| `scripts` | Helper verification scripts: `verify-ios-keyboard.mjs` simulates iOS soft keyboard layout, `verify-voice-panel.mjs` verifies desktop keyboard voice interactions, `verify-voice-mobile.mjs` verifies mobile touch voice input and playback, `verify-typing-draft.mjs` verifies real-time chat typing draft sync, `verify-login-sms-switch.mjs` regression-checks that the SMS code switch is removed from the login page, `verify-email-login.mjs` verifies email code registration/login |

## 4 Key Design Decisions

### 4.1 App-like Experience (PWA + Viewport Lock)

1. `index.html` declares `viewport-fit=cover`, `theme-color`, `apple-mobile-web-app-*`, `manifest`, and `favicon.svg`, so the added-to-home-screen app runs full screen in standalone mode;
2. The viewport is locked globally: `html/body` disallow page-level scrolling and bounce (`overflow: hidden` + `overscroll-behavior: none`), `body` uses `position: fixed` and follows `--seen-vv-height` / `--seen-vv-offset-top` synced from `visualViewport`, and `#app` height follows the same variable;
3. Page content goes into the `.seen-page` scroll container (`overscroll-behavior: contain`, so scrolling does not chain outward); pages with a fixed bottom bar use `.seen-page--fixed` and allocate their own height;
4. `useViewportSize` replaces `useWindowSize`: it prefers `visualViewport`, ignores changes smaller than 120px as address-bar jitter, and only updates on large changes such as screen rotation or the soft keyboard.

### 4.2 Routing and Requests

1. Routes are generated automatically from directories, path constants live in `PathEnum`, and navigation always goes through `SeenRouterUtils.toPage`;
2. All API requests go through `seenAxios`; the dev server listens on `8101` and proxies `/seen` to the backend at `http://[::1]:10082`.

### 4.3 Dialogue Interpretation with Classical Quotations

1. The feature is off by default and can be toggled in "设置 → 对话古文解读" (Settings → Dialogue Interpretation); turning it on requires reading and accepting the Dialogue Interpretation Privacy Agreement first (the Markdown source lives at `src/main/resources/chat-interpret-privacy-agreement.md` and is bundled with the frontend), and a new agreement version requires re-consent; on consent the client calls `POST /seen/rest-v1/chat/interpret/agreement/agree` to store the consent in the backend temporal table `user_agreement_consent` (`valid_from / valid_to` keeps the full history and supports time-travel queries), and on entering Settings the `agreed` endpoint reconciles the local state; both that agreement and the original Privacy Protection Guide (`src/main/resources/privacy-security.md`) sit side by side in "设置 → 隐私与安全" (Settings → Privacy & Security) for viewing anytime; when turned off the "解读" entry is hidden in the chat window and no interpretation is requested;
2. Once enabled, newly arrived messages (text messages pushed over SSE or text messages you just sent) immediately trigger a background interpretation of the recent text dialogue, with debouncing to merge consecutive messages; results are cached per dialogue content, so the popup shows the latest result instantly when opened and refreshes automatically on new messages, while the "解读" nav entry shows a small unread dot when the popup is closed; the popup sits at the bottom (72% of the screen height, independently scrollable body) without touching the message list, input box, or SSE connection, and blurs the input first to dismiss the keyboard;
3. Only the latest 12 non-empty text messages are submitted (chronological order, labelled "我 / 对方"); when the dialogue is unchanged the previous result is reused, while "重新解读" (Re-interpret) forces a refresh;
4. The API is `POST /seen/rest-v1/chat/interpret/last-dialogue`; the backend calls the LLM (Ollama `qwen3.5:0.8b` in both development and production; in production it is the Ollama container on the `shared` network) and requires real classical quotations with their chapter/passage sources (e.g. 《论语·学而》第一则), returning an overall reading plus each quotation, its source, plain translation, and underlying implication; the latest message is always included in the itemised interpretation (the backend validates this and retries once when missing); when the conversation is in English it switches to classical English literature (sources such as Hamlet, Act 3, Scene 1) and the result is in English;
5. Model name and related settings are chosen by the backend (pinned to local Ollama in `local-config/common-chixuehui.yml` for development, supplied by `ARK_AI_*` environment variables pointing to `http://ollama:11434/v1` in production); the frontend never touches the API key.

### 4.4 Time-zone Display and Preferences

1. Server times are UTC instants: `DateUtil.parseServerDateTime` parses strings with `Z`/offset as absolute instants and treats offset-less strings as UTC, while `DateUtil.formatInZone` formats for any IANA zone; pure dates (e.g. birthdays) use `createLocalDate` / `parseDateOnly` and are never shifted by time zone;
2. The "时区" (Time zone) item in Settings supports "Follow device (auto-detected device time zone)", common IANA zones and custom input; saving calls `POST /seen/rest-v1/user/self-info/save-time-zone` to persist `user.time_zone` on the server and updates the local cache (`seen-time-zone`); `self-user-info` returns `timeZone`, where `null` means following the device;
3. After a successful login the time zone is synchronised automatically: an existing server value wins, otherwise the current device time zone is reported; all time rendering goes through `TimeZoneUtil.formatDateTime` using the effective user time zone.

### 4.5 Development Environment Conventions

1. VSCode is recommended, with Volar and TypeScript Vue Plugin (Volar) installed and the legacy Vetur disabled;
2. Volar can take over the TS service to speed up compilation: run `Extensions: Show Built-in Extensions` from the command palette → disable `TypeScript and JavaScript Language Features` (workspace) → `Developer: Reload Window`;
3. TypeScript cannot recognize `.vue` files out of the box; type checking uses `vue-tsc` instead of plain `tsc`, and the editor relies on Volar for component types.

### 4.6 Real-Time Chat Typing Draft Sync

1. The sender watches the text input `currentInputText` and uses `createTypingDraftScheduler` to throttle calls to `POST /seen/sse-v1/chat/two-chat/typing` with body `{toUserId, text}` (first character sent immediately, updates coalesced within a 250ms window, text trimmed and truncated to 500 characters); clearing the input, leaving text input mode, sending a message or leaving the chat page pushes an empty draft so the peer hides the preview;
2. The receiver listens for the named `typing` event on the chat page's existing SSE connection (the default event remains the message ID push for old-client compatibility), accepts only events whose `fromUserId` equals the current chat peer, and shows "对方正在输入" plus the live draft text above the input bar (line breaks preserved, long drafts auto-scroll to the bottom); the preview hides on an empty draft, after 6 seconds without updates, or when a new message arrives;
3. Drafts are pushed in memory through `seen-socket` without persistence; sender-side network errors are ignored silently and never affect normal message sending.

### 4.7 Login Page and Email Verification-Code Registration/Login

1. The login page no longer shows the "使用验证码登录" (Use SMS code to log in) switch or the SMS code input; the phone tab logs in directly with the phone number (calls `POST /seen/public-v1/login/phone`; SMS verification is disabled by default);
2. The login page provides two tabs, "手机号登录" (Phone login) and "邮箱验证码登录" (Email code login); the email tab shows the email field, the email code field and the "发送验证码" (Send code) button with a 60-second countdown (the email field is locked while counting down); clicking "发送验证码" calls `POST /seen/public-v1/login/email/send-code?email=...` to obtain a `codeId`;
3. Email format is validated client-side first (matching the backend rules: trimmed, lowercased, at most 128 characters, valid email format); empty or malformed emails are rejected without a request; clicking "登录 / 注册" (Login / Register) calls `POST /seen/public-v1/login/email` with `{email, codeId, code}`; the backend registers the email automatically on first login and logs in directly for existing emails, then the client stores the token and syncs the time zone.

### 4.8 Company-Name Suggestions

1. While the user types in the company field of the "编辑基础资料 → 公司" (Edit basic profile → Company) popup, the client calls `GET /seen/rest-v1/user/company-name/suggest?keyword=...` after a 250 ms debounce; an empty or whitespace-only input sends no request and clears the dropdown; responses are discarded by sequence number so a slow response cannot overwrite newer input;
2. Suggestions returned by the backend are listed under the field; tapping one fills the field and collapses the list; closing the popup or confirming clears the suggestions and any pending timer;
3. Tapping "确定" (Confirm) silently reports the company name via `POST /seen/rest-v1/user/company-name/record?companyName=...` (nothing is reported when it normalises to empty, and failures never block saving); the backend writes it to Redis and persists it asynchronously to MySQL only when it is not already in the dictionary;
4. The matching rules live in `src/main/ts/util/consumer/company-name-util.ts` (keyword normalisation, whether to suggest, request parameter building), covered by `src/test/ts/company-name-util.spec.ts`.

### 4.9 Page Loading States and Interaction Polish

1. Every page under `/consumer` is covered by the global skeleton `SeenPageSkeleton.vue` while data is loading, with the layout picked automatically from the route: chat list `list`, recommendation card `card`, profile / friend info `profile`, chat window `chat`, form & settings `form`, everything else `detail`; the skeleton shows a "正在加载内容…" hint and a shimmer animation on top;
2. The loading coordinator `src/main/ts/util/consumer/page-loading.ts` cooperates with `seen-axios`: the skeleton appears 120 ms after route entry (fast requests never flash it), counts the initial business requests, fades out after they all settle while keeping a 240 ms minimum display time, and falls back to a 2.6 s timeout; static pages (`WelcomePage`, `LoginPage`, `AboutSeen`, `PrivacySecurity`, `PageNotFound`) skip the skeleton;
3. `App.vue` adds a `seen-view` fade transition to the routed view, and `style.css` adds touch press feedback (buttons, cells, images fade slightly on `:active` under `@media (hover: none)`) plus a shared `.seen-empty-state` block (icon + title + description), already applied to the chat request list and the recommendation page;
4. The coordinator is covered by `src/test/ts/page-loading.spec.ts` (variant mapping, delayed show and fade-out, fast requests without flashing, static-page skip, timeout fallback).

## 5 Versioning and Release Conventions

1. The version number is read from the local `.env.secret.txt` variable `SEEN_VERSION` and written into `package.json`;
2. Node uses the version bundled with the IDE; see "Local Development and Build (One-Click)" in [HELP.md](HELP.md) for the exact path;
3. npm publishing is handled by `.github/workflows/npm-publish.yml`; see Section 3 of [HELP.md](HELP.md) for the steps.

## 6 Documentation Navigation

| Document | Purpose |
|---|---|
| [README.md](README.md) | 项目介绍（简体中文） |
| [README.en.md](README.en.md) | Project introduction (English, this file) |
| [HELP.md](HELP.md) | Operations manual: one-click local dev and build, Git commit and tagging, npm publish, simulation commands |
| [Vite Configuration Reference](https://vitejs.dev/config/) | Official Vite configuration docs |

---

池老师出品
