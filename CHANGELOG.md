# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## [3.2.1](https://git.braxt.in/braxton/Paras/compare/v3.2.0...v3.2.1) (2026-12-15)

### Bug Fixes

* **android:** keep the http WebView scheme so upgrading users keep their Firebase uid ([a32c6f1](https://git.braxt.in/braxton/Paras/commit/a32c6f18733572778b7e8a743e765ec715a907cc))
* **release:** rewrite versionCode/versionName in the AGP 8 property syntax and fail if the bump did not apply ([0002971](https://git.braxt.in/braxton/Paras/commit/00029715bbf53116fc95e61f4dbf64a869b0259b))
* **theme:** style the status bar from the in-app theme through core SystemBars ([1eda0ae](https://git.braxt.in/braxton/Paras/commit/1eda0aec628f76effaa15dcd11605f9224ecedb3)), closes [#188](https://git.braxt.in/braxton/Paras/issues/188)

## 3.2.0 (2026-12-14)

### Features

* Add Firestore export outputs and seed data script ([ed752c9](https://git.braxt.in/braxton/Paras/commit/ed752c93065bb3726814cebb09986c415ddd50e9))
* add LoggerService and migrate horizontal calendar off console.error ([0d0d088](https://git.braxt.in/braxton/Paras/commit/0d0d088518a146ee36b7c246b8e95e742f727d6e)), closes [#123](https://git.braxt.in/braxton/Paras/issues/123)
* **agent:** add baseline checks before processing issues to ensure a clean state ([fc4455e](https://git.braxt.in/braxton/Paras/commit/fc4455e4f38be83bd16770f49e0d5ed3ab008118))
* **agent:** allow dependency changes; the draft PR flags them for review ([d5432f5](https://git.braxt.in/braxton/Paras/commit/d5432f57ae6ce484ee2413c7babcc1c0a3c6a0da))
* **agent:** Forgejo issue -> draft PR pipeline on Claude Code (headless) ([22bf53f](https://git.braxt.in/braxton/Paras/commit/22bf53f11c6a2ea5d3ffe503781142a69d8bbe61))
* **agent:** Forgejo issue -> draft PR pipeline on Claude Code (headless) ([41d2b01](https://git.braxt.in/braxton/Paras/commit/41d2b017d39a8c85f1566740c2430bff4f133657))
* **agent:** human-only label marks work the pipeline must not take ([b5aee90](https://git.braxt.in/braxton/Paras/commit/b5aee90fcc446fe4b105a63160cc284f331858fb))
* **agent:** pr-fix never pushes red; cap and empty-queue alerts ([5bbb01b](https://git.braxt.in/braxton/Paras/commit/5bbb01b89503aed45149972f92415782fcef9a5a))
* **agent:** start only on schedule or manual run; ai-ready labeling just queues ([b04e66c](https://git.braxt.in/braxton/Paras/commit/b04e66cddde699e19de206536b4b255da86d4620))
* **agent:** start only on schedule or manual run; ai-ready labeling just queues ([5ddf66c](https://git.braxt.in/braxton/Paras/commit/5ddf66c432de75911c8ce963fcbc30a2d12a251d))
* **card-detail:** add showBorder input and compute cardClasses for dynamic styling ([215bcd0](https://git.braxt.in/braxton/Paras/commit/215bcd08ab3c8e0d873559cbbac6d700baee963d))
* **ci:** Claude PR review and review-fix loop ([67eae2c](https://git.braxt.in/braxton/Paras/commit/67eae2c6ef649d4183b0293959fc67af7a74c3e1))
* **ci:** Claude PR review and review-fix loop ([4acd186](https://git.braxt.in/braxton/Paras/commit/4acd186809386ce5eb210a49607b15179a59f2a0))
* **claude:** /create-issue writes agent-ready Forgejo issues ([dd6b1d5](https://git.braxt.in/braxton/Paras/commit/dd6b1d573987e1e448638cf05e358c070630228e))
* **claude:** /create-issue writes agent-ready Forgejo issues ([999b783](https://git.braxt.in/braxton/Paras/commit/999b783c2de28d89746e87e23e9e4e7baa26c244))
* **claude:** /triage and /land-pr commands ([e76e800](https://git.braxt.in/braxton/Paras/commit/e76e800f9063915cf6b3b48300d390e9d9e13491))
* **claude:** /triage and /land-pr commands ([8e2ef92](https://git.braxt.in/braxton/Paras/commit/8e2ef92e4aa0f7d7f5ab909916284fdcd4a08082))
* enhance onboarding experience with new UI and features ([0a1a7a1](https://git.braxt.in/braxton/Paras/commit/0a1a7a14b6d44a9938d4194d7c63d365edd4fcf4))
* implement custom PageTitleStrategy for dynamic title management and add related tests ([2884bb7](https://git.braxt.in/braxton/Paras/commit/2884bb7b6f1cfd02ed2b50fc1f8bbf8641ed1edd))
* **onboarding:** enhance intro page styles and add new content ([10e3afb](https://git.braxt.in/braxton/Paras/commit/10e3afb4b4f5a474793262baa0f0bf3ba7c39942))
* Refactor card detail and horizontal calendar components for improved styling and functionality ([e22a598](https://git.braxt.in/braxton/Paras/commit/e22a598c56581a0b64f249f35e801a8db8efe14f))
* **release:** two-button release flow (cut PR from dev, tag + build + deploy on merge) ([1b4af6d](https://git.braxt.in/braxton/Paras/commit/1b4af6d35574790baf2f7d5e9e8cf4a5d37f76ef))
* **release:** two-button release flow (cut PR from dev, tag + build + deploy on merge) ([e1c8fd4](https://git.braxt.in/braxton/Paras/commit/e1c8fd4b275edde5a98b8714e4b05810069da15f))
* remove home and settings pages, introduce card detail and horizontal calendar components ([4fd9956](https://git.braxt.in/braxton/Paras/commit/4fd99561a36704338f8b1c59c8e64d1579271985))
* **settings:** show the anonymous user ID in the About dialog for data-deletion requests ([504df01](https://git.braxt.in/braxton/Paras/commit/504df018ca797ecbaeff3ca054d573702d8c78ce)), closes [#203](https://git.braxt.in/braxton/Paras/issues/203)

### Bug Fixes

* **a11y:** use native day buttons and label the calendar modal ([01703c3](https://git.braxt.in/braxton/Paras/commit/01703c346a53c70c2a8f08d34f9423b244f560fe)), closes [#127](https://git.braxt.in/braxton/Paras/issues/127)
* **android:** include the Cordova purchase and launch-review plugins in the native build ([4463bb4](https://git.braxt.in/braxton/Paras/commit/4463bb4c5485f05d302eee439cef794398a446b8))
* **android:** mauve splash that stays up until the first route renders ([9c68b39](https://git.braxt.in/braxton/Paras/commit/9c68b39849c1c52ef5f7b9c8e5bdb3cf52ea10b9)), closes [#183](https://git.braxt.in/braxton/Paras/issues/183), references [#7A5A8A](https://git.braxt.in/braxton/Paras/issues/7A5A8A) [#A77EB0](https://git.braxt.in/braxton/Paras/issues/A77EB0) [#A77EB0](https://git.braxt.in/braxton/Paras/issues/A77EB0) [#4F46E5](https://git.braxt.in/braxton/Paras/issues/4F46E5)
* **app:** dismiss the "Network Error" alert when the connection comes back ([c2a49d0](https://git.braxt.in/braxton/Paras/commit/c2a49d0581aec0e9cf0d76bc1feb0283b1674c0e)), closes [#181](https://git.braxt.in/braxton/Paras/issues/181)
* **app:** write the FCM token and type to users/<uid> on registration ([83ab4f8](https://git.braxt.in/braxton/Paras/commit/83ab4f8b6a7afbfdb7161ae0147491a976425b91)), closes [#184](https://git.braxt.in/braxton/Paras/issues/184), references [#182](https://git.braxt.in/braxton/Paras/issues/182)
* **ci:** post request_changes reviews on the bot's own PRs as COMMENT and drop the plain-comment fallback ([bb0ff17](https://git.braxt.in/braxton/Paras/commit/bb0ff17bea54ae774c7faf30bd5a2681522ecf75)), closes [#189](https://git.braxt.in/braxton/Paras/issues/189)
* **deps:** upgrade swiper 11 → 14 to patch prototype pollution (GHSA-hmx5-qpq5-p643) ([3bf4144](https://git.braxt.in/braxton/Paras/commit/3bf4144c033b8173fb987d4c4a50de1c9f8e4382)), closes [#111](https://git.braxt.in/braxton/Paras/issues/111)
* **functions:** parse ASP date ids in UTC so parseASPDate ignores the host timezone ([b3cdc65](https://git.braxt.in/braxton/Paras/commit/b3cdc654d769b51450ec38641bee1edea4735588)), closes [#164](https://git.braxt.in/braxton/Paras/issues/164)
* **functions:** read recipients from users/ and send fixed-hour notifications hourly ([538366d](https://git.braxt.in/braxton/Paras/commit/538366d53db308ff1a224863f2b70efd67798791)), closes [#185](https://git.braxt.in/braxton/Paras/issues/185), references [#182](https://git.braxt.in/braxton/Paras/issues/182)
* **functions:** run Cloud Functions on the Node 22 runtime ([8769742](https://git.braxt.in/braxton/Paras/commit/87697427064195e9fbc3ddd68566e8861be1e67c)), closes [#149](https://git.braxt.in/braxton/Paras/issues/149), references [#158](https://git.braxt.in/braxton/Paras/issues/158) [#159](https://git.braxt.in/braxton/Paras/issues/159)
* **functions:** treat "meters are suspended" days as unmetered ([2f89a7b](https://git.braxt.in/braxton/Paras/commit/2f89a7b729585aa7061f461d7a950bc8f90eebe0)), closes [#163](https://git.braxt.in/braxton/Paras/issues/163)
* **home:** emit empty feed on error so loading state clears ([759059f](https://git.braxt.in/braxton/Paras/commit/759059f735b21ec8dba556a56fb917abda21e5a5)), closes [#122](https://git.braxt.in/braxton/Paras/issues/122)
* **home:** keep swiper.allowTouchMove in sync so the day strip no longer flips the outer view ([936ca7a](https://git.braxt.in/braxton/Paras/commit/936ca7ab8183f1a4196ebb9a6a3fffd68b07263b)), closes [#180](https://git.braxt.in/braxton/Paras/issues/180)
* **mcp:** update Forgejo server configuration with correct host and access token ([1bf1ada](https://git.braxt.in/braxton/Paras/commit/1bf1adaf66f210ce9387f1503b1d9fbc43eb5c37))
* **notify:** report the HTTP status of ntfy posts and support a NOTIFY_TOKEN bearer token ([d743377](https://git.braxt.in/braxton/Paras/commit/d7433773898b54d321b405545ad5c32b1b02579d))
* replace deprecated toPromise and handle fire-and-forget navigation ([e7c915f](https://git.braxt.in/braxton/Paras/commit/e7c915fd480cb95cdc7d49edd5bd077fa85ffe38)), closes [#120](https://git.braxt.in/braxton/Paras/issues/120)
* run BaseFirestoreService.getById inside runInInjectionContext ([93ad963](https://git.braxt.in/braxton/Paras/commit/93ad9631f1e83f06a7e4e412a67b5cde11195297)), closes [#121](https://git.braxt.in/braxton/Paras/issues/121)
* **security:** apply non-breaking npm audit fixes for transitive CVEs ([#134](https://git.braxt.in/braxton/Paras/issues/134)) ([a18d2da](https://git.braxt.in/braxton/Paras/commit/a18d2da9ae3d00e4f8971cb5c1d9762e5f9f2ee7)), closes [#110](https://git.braxt.in/braxton/Paras/issues/110)
* **security:** gate dev-only cleartext settings behind dev opt-in ([0ba0c52](https://git.braxt.in/braxton/Paras/commit/0ba0c5222bc88d277a6c817862ec3636ccf2acc1)), closes [#114](https://git.braxt.in/braxton/Paras/issues/114)
* **security:** patch Angular to 20.3.24 for XSS and XSRF CVEs ([933d6c3](https://git.braxt.in/braxton/Paras/commit/933d6c368204b0fe3e4ffee9c9b6ba355131ecd2)), closes [#112](https://git.braxt.in/braxton/Paras/issues/112)
* **settings:** replace 'immediately' notification options with NotificationTime hour values ([cee9aa7](https://git.braxt.in/braxton/Paras/commit/cee9aa741a8ee9a44da833bcb99ba2ba5539c43b)), closes [#195](https://git.braxt.in/braxton/Paras/issues/195), references [#195](https://git.braxt.in/braxton/Paras/issues/195)
* **theme:** load variables.scss after global.scss so the app's own blue beats Ionic's default ([aea1223](https://git.braxt.in/braxton/Paras/commit/aea1223ca11113997bc503c6f9cfb5e2d1a53fb8)), closes [#186](https://git.braxt.in/braxton/Paras/issues/186), references [#0054e9](https://git.braxt.in/braxton/Paras/issues/0054e9) [#0054e9](https://git.braxt.in/braxton/Paras/issues/0054e9) [#3880ff](https://git.braxt.in/braxton/Paras/issues/3880ff) [#428cff](https://git.braxt.in/braxton/Paras/issues/428cff) [#3880ff](https://git.braxt.in/braxton/Paras/issues/3880ff) [#3880ff](https://git.braxt.in/braxton/Paras/issues/3880ff) [#428cff](https://git.braxt.in/braxton/Paras/issues/428cff)
