# Privacy guard

Skaldleaf's developers keep real, unpublished writing in their own vaults. The privacy guard keeps that material out of this public repository: out of the files, out of the history, and out of CI logs.

It has three layers:

1. **The rule.** Use invented sample data only ([AGENTS.md](../AGENTS.md) §1).
2. **Local git hooks.** These block a commit or push that contains private material.
3. **CI.** A backstop scan of the whole history that never prints what it matched.

## What it checks

| Rule | Catches |
| --- | --- |
| `private-term` | Words and phrases from your own private term list (titles, character names, places, coined words, people's names) |
| `email` | Any email address, except GitHub `noreply`, `example.com`/`.org`/`.net`, and reserved test domains |
| `identity` | A commit author or committer email that isn't a `noreply` address |
| `home-path`, `session-path` | Absolute paths from someone's machine |
| `secret`, `secret-file` | API tokens, private keys, `.env` files |
| `vault-artifact` | `.obsidian/` folders, `.parquet` indexes, `vault/` folders |

Text and terms are normalized the same way: case, accents, punctuation, camelCase, and slugs are all ignored. So "Lighthouse Ledger", `lighthouse-ledger`, `lighthouseLedger`, and `lighthouseledger` are one term. Phrases also match when they're wrapped across lines.

## How the private terms stay private

The plaintext term list never leaves your machine:

```
~/.config/skaldleaf/
  private-terms.txt   your terms, one per line (never committed)
  allow-terms.txt     ordinary words you've ruled out as false positives
  scan.key            a random key
```

CI can't see the list, so it gets `.privacy/digests.txt` instead. That file holds a keyed hash (HMAC-SHA256, truncated to 96 bits) of each term, padded with random decoys. Without the key the digests reveal nothing, not even how many terms there are. The key exists only on your machine and as the GitHub Actions secret `SKALDLEAF_SCAN_KEY`. Secrets aren't passed to pull requests from forks, so those run only the generic checks.

## Setup

**Contributors.** Turn on the hooks. You'll get the generic checks:

```sh
npm run prepare
```

**Vault owners** (anyone who develops Skaldleaf next to real writing):

```sh
# 1. Build your term list from your vault. It's written to ~/.config/skaldleaf/.
node scripts/build-private-terms.mjs --vault /path/to/vault \
  --exclude <web-clips-folder> --common-corpus <web-clips-folder> \
  --deep-tag "movie ideas" --deep-tag fiction --deep <people-folder> --deep <profile-note.md>

# 2. Create the scan key and give CI a copy.
node scripts/privacy-scan.mjs --init-key
gh secret set SKALDLEAF_SCAN_KEY < ~/.config/skaldleaf/scan.key

# 3. Refresh the digests CI uses, and commit them.
npm run privacy:digests

# 4. Make the check mandatory on this machine. Hooks will refuse to run without your term list.
git config skaldleaf.privacyRequired true
```

The builder keeps every distinctive note title and reads notes with the tags you choose (`--deep-tag`) in full for names and coined words. It skips ordinary vocabulary: a word counts as ordinary if it's in the system dictionary, or if it appears in several public web clips (`--common-corpus`). You can add terms by hand with `--extra <file>`. Rebuild whenever you add new stories. The pre-push hook fails if `.privacy/digests.txt` is out of date.

## Running it by hand

```sh
npm run privacy:scan        # working tree
npm run privacy:history     # every commit, message, and identity
node scripts/privacy-scan.mjs --files some/file.md   # files outside the repo, before you copy them in
```

## Limits

The scanner matches words and phrases. It can't tell that a paragraph retells your story in new words, or that a "new" character is yours under another name. Rule 1 is the real protection. Write sample content from scratch, and never adapt it from your own notes.
