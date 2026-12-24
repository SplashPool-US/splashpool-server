# Changelog

What's new in Splash Pool, newest first. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/). Each release is tagged `vX.Y.Z`.

For the full technical list of changes from upstream public-pool (required by the GPL), see [CHANGES.md](CHANGES.md).

<!--
Releasing (part of shipping, every release):
1. Write user-facing entries under [Unreleased] (Added / Changed / Fixed / Security). Technical detail goes in
   commit messages and CHANGES.md. This file is public: no internal paths or server details, and Security lists
   only say "Security improvements." (no specifics).
2. Rename [Unreleased] to "[X.Y.Z] - YYYY-MM-DD", add a 2–3 line summary, start a new empty [Unreleased],
   set "version" in package.json (npm version X.Y.Z --no-git-tag-version).
3. Commit, then: git tag -a vX.Y.Z -m "Splash Pool X.Y.Z" && git push origin main vX.Y.Z
4. Website: python3 -I ~/splash/site-tools/changelog.py, then package and upload the site.
-->

## [Unreleased]

### Added
- Holiday snow on the website from December 1 to January 31. The snowflake button in the top bar turns it off in that
  browser, and there is none if your device is set to reduce motion.
- Block celebration on the website: when the pool finds a new block, the Blocks and My stats pages play a short
  animation once. Pick Splash (the default), Rain, Confetti or Off in the footer, with a Preview for each size. It's
  bigger when a block was found solo by the address you're viewing on My stats. Your choice and the last block
  celebrated are saved in your browser only, and the first visit doesn't replay old blocks. If your device is set to
  reduce motion, you get only the caption instead.
- Celebration polish on the website: a caption naming the block ("Block found! 925001 BTC · bitaxe", or a larger "You
  found a block!" for your own solo block); heavier Rain with a soft lightning flicker (no hard white flashes, none if
  your device is set to reduce motion); optional sound with a volume slider, off unless you turn it on; and a small
  "New best share!" celebration on My stats when one of the address's workers beats its best share, which can be turned
  off separately.
- A new top for the Splash Monitor page: one button for each place the agent runs (Umbrel, StartOS and Linux), and a
  "Notify me" email for Windows. Click the word "celebration" to see all three block celebrations in a row: Splash,
  Confetti and Rain.
- The Umbrel, StartOS and Linux buttons on the Splash Monitor page carry your pick into Splash Monitor: after you sign
  up, its Setup opens the one you chose.
- On the Splash Monitor page, the Windows button opens a small form: leave your email address to hear when the Windows
  agent is ready (you confirm it from the email we send). No account needed.
- Block alerts on the home page and the Blocks page: get told when Splash Pool finds a block, as a notification on this
  device, an email, or both. Mining still needs no account, and these alerts are optional. Notifications are asked for
  only when you press "Notify this device", can send one test, and can be turned off from the same box. Emails are
  confirmed from the first message we send, and every one has a link to stop them. On iPhone and iPad, email only.
- The Splash Monitor page now says that alerts can also come as notifications in Chrome on your computer or Android
  phone, turned on for each device from the dashboard, as well as by email.

## [1.1.1] - 2026-11-29

Steadier connections. A miner pointed at the wrong port is recognised and let back in within a minute once you fix
it, and Stratum V2 connections that stall can no longer slow the pool down.

### Fixed
- A miner on the wrong port (for example Stratum V2 on the V1 port) gets only a short block, never a long ban, and
  is back within a minute of being fixed.
- Stratum V2: a connection that stops reading is closed instead of building up a backlog of jobs.

## [1.1.0] - 2026-11-27

Splash Pool speaks Stratum V2, with encrypted connections, on its own port. Stratum V2 miners get exactly the same
Splash Bonus, fee and payout split as everyone else; Stratum V1 is unchanged.

### Added
- Stratum V2 with encrypted connections, on its own port, for miners that support it.
- Miners behind a Stratum V2 proxy such as the SRI Translator each show up as their own worker.
- Pool stats for pool-listing sites.

### Changed
- New miners get their first job immediately.
- Stratum V2 share difficulty is always a whole power of two, so Bitaxe firmware reads it exactly.

### Fixed
- Stratum V2: no duplicate shares when a miner runs through its work quickly.

## [1.0.0] - 2026-11-24

Splash Pool's first release, built on public-pool. Every block pays miners straight from the coinbase: the finder
gets a 1.125 BTC Splash Bonus, and the rest is split by the last 72 hours of work, minus a 0.125% fee.

### Added
- Payouts straight from the block's coinbase: no balances to wait on and no payout runs.
- Shares count over a rolling 72-hour window.
- The Splash Bonus: 1.125 BTC to the miner who finds the block, with no fee taken from it.
- The pool's tag in every block it finds.
- Website stats: pool hashrate, round progress, found blocks with every payout, and stats for your address.
- A testnet pool for trying things out.
- Version rolling (BIP310), which many ASIC miners need.

### Changed
- A minimum share difficulty of 512. Block solutions are always accepted.

### Fixed
- Miner firmware no longer crashes on blocks with very many payouts: the payout list is capped, and the smallest
  slices are shared among the rest.
- Shares are credited at the difficulty they were sent with.
- No "ghost" miners after the pool restarts.
- A block counts as found only once the node accepts it, and it's resubmitted until it's safely buried.
- Payout fixes for duplicate shares, payout addresses and the block finder.

### Security
- Security improvements.

[Unreleased]: https://github.com/SplashPool-US/splashpool-server/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/SplashPool-US/splashpool-server/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/SplashPool-US/splashpool-server/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/SplashPool-US/splashpool-server/releases/tag/v1.0.0
