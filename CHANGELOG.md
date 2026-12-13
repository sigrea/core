# Changelog

## v0.8.0

[compare changes](https://github.com/sigrea/core/compare/v0.7.5...v0.8.0)

- Core now ships as ESM and requires Node.js 26 or later. Node can load the same module with `import` and `require()`. TypeScript consumers using legacy CommonJS resolution should use ESM imports or `NodeNext`. Check that your Sigrea adapters declare support for core 0.8 before upgrading.
- Snapshot handlers notify every subscriber and read the latest value between subscriptions. Subscriptions start immediately. Call the returned function to unsubscribe, pass it to `onDispose` inside a scope, or return it from `onMount` for mount-scoped subscriptions.
- Computed values release their dependencies when the last observer stops. A failing synchronous effect ends its flush, and scope disposal runs every cleanup before reporting errors.

## v0.7.5

[compare changes](https://github.com/sigrea/core/compare/v0.7.4...v0.7.5)

The npm tarball is now tested in a clean Node 24 project before publishing.

## v0.7.4

[compare changes](https://github.com/sigrea/core/compare/v0.7.3...v0.7.4)

### 🩹 Fixes

- Finish unmounting the molecule tree and detach stopped watchers when cleanup throws ([#70](https://github.com/sigrea/core/pull/70)).
- Stop watchers whose initial run throws. If cleanup also throws, report both errors ([#72](https://github.com/sigrea/core/pull/72)).

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.7.3

[compare changes](https://github.com/sigrea/core/compare/v0.7.2...v0.7.3)

### 🩹 Fixes

- Resolve CommonJS types when requiring `@sigrea/core` from TypeScript with `module: node16`.

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.7.2

[compare changes](https://github.com/sigrea/core/compare/v0.7.1...v0.7.2)

### 📖 Documentation

- Clarify event-driven action examples ([#59](https://github.com/sigrea/core/pull/59))
- Improve core package docs ([#60](https://github.com/sigrea/core/pull/60))
- Link use package references ([#61](https://github.com/sigrea/core/pull/61))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.7.1

[compare changes](https://github.com/sigrea/core/compare/v0.7.0...v0.7.1)

### 🏡 Chore

- Harden core contract and release checks ([#56](https://github.com/sigrea/core/pull/56))
- Refresh browser compatibility data ([#57](https://github.com/sigrea/core/pull/57))
- Update alien-signals runtime integration ([#58](https://github.com/sigrea/core/pull/58))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.7.0

[compare changes](https://github.com/sigrea/core/compare/v0.6.0...v0.7.0)

### 🚀 Enhancements

- Add live molecule props ([#54](https://github.com/sigrea/core/pull/54))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.6.0

[compare changes](https://github.com/sigrea/core/compare/v0.5.0...v0.6.0)

### 🚀 Enhancements

- Add pausable watch handles ([#52](https://github.com/sigrea/core/pull/52))

### 🩹 Fixes

- Auto-format package.json after changelogen in release tasks ([9302b6e](https://github.com/sigrea/core/commit/9302b6e))

### 🏡 Chore

- Add Codex local environment setup ([#51](https://github.com/sigrea/core/pull/51))
- Require Node 24 for core releases ([#53](https://github.com/sigrea/core/pull/53))

### ✅ Tests

- Strengthen public API coverage ([#50](https://github.com/sigrea/core/pull/50))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))
- Aose-yuu <aose.developer@gmail.com>

## v0.5.0

[compare changes](https://github.com/sigrea/core/compare/v0.4.4...v0.5.0)

### 🚀 Enhancements

- ⚠️  Introduce molecule mount lifecycle ([#49](https://github.com/sigrea/core/pull/49))

### 🏡 Chore

- Add mise release_major task ([2d4908e](https://github.com/sigrea/core/commit/2d4908e))

#### ⚠️ Breaking Changes

- ⚠️  Introduce molecule mount lifecycle ([#49](https://github.com/sigrea/core/pull/49))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>
- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.4.4

[compare changes](https://github.com/sigrea/core/compare/v0.4.3...v0.4.4)

### 🩹 Fixes

- Disable __DEV__ checks to prevent browser runtime errors ([#47](https://github.com/sigrea/core/pull/47))
- Comment out __DEV__ constant and imports ([#48](https://github.com/sigrea/core/pull/48))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.4.3

[compare changes](https://github.com/sigrea/core/compare/v0.4.2...v0.4.3)

### 🏡 Chore

- Update alien-signals to 3.1.1 ([#46](https://github.com/sigrea/core/pull/46))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.4.2

[compare changes](https://github.com/sigrea/core/compare/v0.4.0...v0.4.2)

### 🩹 Fixes

- Formatting of inspired by section in README ([9ec866d](https://github.com/sigrea/core/commit/9ec866d))

### 📖 Documentation

- Clarify changelogen forced version usage ([9cd3fb3](https://github.com/sigrea/core/commit/9cd3fb3))
- Add inspirations section and adapters to README ([#45](https://github.com/sigrea/core/pull/45))

### 🏡 Chore

- Add mise tasks for releases ([#44](https://github.com/sigrea/core/pull/44))
- **release:** V0.4.1 ([5a81e0d](https://github.com/sigrea/core/commit/5a81e0d))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>
- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.4.1

[compare changes](https://github.com/sigrea/core/compare/v0.4.0...v0.4.1)

### 🩹 Fixes

- Formatting of inspired by section in README ([9ec866d](https://github.com/sigrea/core/commit/9ec866d))

### 📖 Documentation

- Clarify changelogen forced version usage ([9cd3fb3](https://github.com/sigrea/core/commit/9cd3fb3))
- Add inspirations section and adapters to README ([#45](https://github.com/sigrea/core/pull/45))

### 🏡 Chore

- Add mise tasks for releases ([#44](https://github.com/sigrea/core/pull/44))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))
- Aose-yuu <aose.developer@gmail.com>

## v0.4.0

[compare changes](https://github.com/sigrea/core/compare/v0.3.1...v0.4.0)

### 💅 Refactors

- ⚠️  Migrate logic module to molecule factories ([#42](https://github.com/sigrea/core/pull/42))

### 🏡 Chore

- Streamline PR template with concise checks ([0ce7d94](https://github.com/sigrea/core/commit/0ce7d94))
- Streamline PR template with concise checks ([#41](https://github.com/sigrea/core/pull/41))

### 🤖 CI

- Migrate to OIDC trusted publishing ([#43](https://github.com/sigrea/core/pull/43))

#### ⚠️ Breaking Changes

- ⚠️  Migrate logic module to molecule factories ([#42](https://github.com/sigrea/core/pull/42))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))
- Aose-yuu <aose.developer@gmail.com>

## v0.3.1

[compare changes](https://github.com/sigrea/core/compare/v0.3.0...v0.3.1)

### 📖 Documentation

- Add scope cleanup error handling section to README ([#39](https://github.com/sigrea/core/pull/39))
- Fix defineLogic syntax in README examples ([#40](https://github.com/sigrea/core/pull/40))

### 🏡 Chore

- **release:** V0.3.0 ([aae3343](https://github.com/sigrea/core/commit/aae3343))
- **release:** V0.3.0 ([#37](https://github.com/sigrea/core/pull/37))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))
- Aose-yuu <aose.developer@gmail.com>

## v0.3.0

[compare changes](https://github.com/sigrea/core/compare/591a7f8...v0.3.0)

### 🚀 Enhancements

- Async lifecycle ([#36](https://github.com/sigrea/core/pull/36))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.2.4

[compare changes](https://github.com/sigrea/core/compare/v0.2.3...v0.2.4)

### 🏡 Chore

- **ci:** Drop github packages publishing ([85a2f96](https://github.com/sigrea/core/commit/85a2f96))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>

## v0.2.3

[compare changes](https://github.com/sigrea/core/compare/v0.2.2...v0.2.3)

### 🩹 Fixes

- Quote npm config keys for gh packages ([45c8320](https://github.com/sigrea/core/commit/45c8320))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>

## v0.2.2

[compare changes](https://github.com/sigrea/core/compare/v0.2.1...v0.2.2)

### 🩹 Fixes

- Configure npmrc for github packages ([0e8258a](https://github.com/sigrea/core/commit/0e8258a))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>

## v0.2.1

[compare changes](https://github.com/sigrea/core/compare/v0.2.0...v0.2.1)

### 🩹 Fixes

- Set always-auth for github packages scope ([c428fc4](https://github.com/sigrea/core/commit/c428fc4))

### ❤️ Contributors

- Aose-yuu <aose.developer@gmail.com>

## v0.2.0


### 🚀 Enhancements

- Add reactive system foundation ([#9](https://github.com/sigrea/core/pull/9))
- Align core stores with lifecycle-aware semantics ([#18](https://github.com/sigrea/core/pull/18))
- ⚠️  Adopt alien-signals v3 with integrated deep signals ([#20](https://github.com/sigrea/core/pull/20))
- Surface scope cleanup failures through handler API ([#24](https://github.com/sigrea/core/pull/24))
- ⚠️  Build internal reactivity on alien-signals ([#32](https://github.com/sigrea/core/pull/32))

### 🩹 Fixes

- Install pnpm before enabling cache ([#28](https://github.com/sigrea/core/pull/28))

### 💅 Refactors

- Flatten package structure ([#23](https://github.com/sigrea/core/pull/23))

### 📖 Documentation

- Clarify watch primitives and cleanup guidance ([#26](https://github.com/sigrea/core/pull/26))

### 🏡 Chore

- Bootstrap oss foundation ([#3](https://github.com/sigrea/core/pull/3))
- Initialize openspec tooling ([#6](https://github.com/sigrea/core/pull/6))
- Archive outline core stores change ([#19](https://github.com/sigrea/core/pull/19))
- Release 0.1.0 ([#27](https://github.com/sigrea/core/pull/27))
- Update biome.json file scope ([#33](https://github.com/sigrea/core/pull/33))
- Add changelogen ([#34](https://github.com/sigrea/core/pull/34))

### 🤖 CI

- Enable codeql analysis ([#29](https://github.com/sigrea/core/pull/29))
- Publish to github packages ([#30](https://github.com/sigrea/core/pull/30))

#### ⚠️ Breaking Changes

- ⚠️  Adopt alien-signals v3 with integrated deep signals ([#20](https://github.com/sigrea/core/pull/20))
- ⚠️  Build internal reactivity on alien-signals ([#32](https://github.com/sigrea/core/pull/32))

### ❤️ Contributors

- Aose ([@aose-yuu](https://github.com/aose-yuu))

## v0.1.0

### 🚀 Enhancements

- Initial release providing the core reactive primitives and logic utilities.
