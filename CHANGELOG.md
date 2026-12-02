# Changelog

What's new in Splash Pool, newest first. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/). Each release is tagged `vX.Y.Z`.

For the full technical list of changes from upstream public-pool (required by the GPL), see [CHANGES.md](CHANGES.md).

<!--
Releasing (part of shipping, every release):
1. Write user-facing entries under [Unreleased] (Added / Changed / Fixed / Security). Technical detail goes in
   commit messages and CHANGES.md.
2. Rename [Unreleased] to "[X.Y.Z] - YYYY-MM-DD", add a 2–3 line summary, start a new empty [Unreleased],
   set "version" in package.json (npm version X.Y.Z --no-git-tag-version).
3. Commit, then: git tag -a vX.Y.Z -m "Splash Pool X.Y.Z" && git push origin main vX.Y.Z
4. Website: python3 -I ~/splash/site-tools/changelog.py, then package and upload the site.
-->

## [Unreleased]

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
- Connections that flood bad shares or junk are closed, with a cap on connections per address.
- Absurd share difficulties are capped before they reach a miner.
- The pool's API is read-only and not exposed beyond the website.
- Upstream's published test certificate and key were removed.

[Unreleased]: https://github.com/bryceeshelman-beep/splashpool-server/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/bryceeshelman-beep/splashpool-server/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/bryceeshelman-beep/splashpool-server/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/bryceeshelman-beep/splashpool-server/releases/tag/v1.0.0
