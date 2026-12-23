# Import and Export

## Encrypted backup/restore
- Existing `.vaultkey` encrypted backup/restore remains supported. Files contain the vault header, ciphertext records, and a sealed manifest; they open only with the file’s master password or recovery key.
- Restores/replacements require integrity checks and explicit confirmation before destructive actions.
- Opt-in scheduled backups write the same encrypted file format to the chosen sync file every 6/12/24/72 hours while the app is open and unlocked; no network request is made.

## CSV import
- Supports parsing, automatic column mapping, and preview for generic and Bitwarden-compatible CSV headers; 1Password/KeePass-compatible exports are handled only where mappings are reliable (verify per file in preview). Column mapping is automatic, not manually editable.
- Import flow: parse → map columns → preview records (paged, with hidden selected rows counted) → detect duplicates/invalid rows/unsafe URL schemes → user selects records → encrypt and store in one transaction. No plaintext temp files are retained.
- One-time code secrets, custom fields and item types are imported. VaultKey shows codes from a base32 key or an `otpauth://totp/` link. Other kinds, such as `steam://`, are kept as hidden fields without a code. Columns it does not know are named in the preview.
- **Do not claim compatibility with a format that has not been tested.** Always review preview.

## CSV export (not encrypted)
- Settings → **Export as CSV** writes every item except deleted ones. It exists so that people can leave, not for backups.
- It needs a ticked statement and the master password. Wrong passwords wait longer each time, as they do when unlocking. The export is noted in the activity list.
- Values are written exactly as saved. A spreadsheet may run a value that starts with `=`, `+`, `-` or `@` as a formula, so the dialog says to import the file, not open it.
- Not included: password history, reminders and dates.
- Importing the file again brings back every exported field (`tests/unit/importCsv.test.ts`).

## Privacy
- Imported data is encrypted immediately into the local vault. No external service is used for import.
