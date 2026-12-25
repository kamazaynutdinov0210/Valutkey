# VaultKey user guide

VaultKey keeps your passwords locked on your own phone or computer. You unlock them with one master password. Nothing is sent to anyone, and nobody, including whoever runs the website, can read or reset your passwords for you.

## The three things to understand first
1. **Master password.** The one password you remember. It unlocks everything. Make it long (a few random words is best) and never reuse it.
2. **Recovery key.** A long code shown once when you set up. It is the **only** way back in if you forget the master password. Write it on paper or store it somewhere safe that is not on this device.
3. **Backups.** Your passwords live in your browser. If the browser clears its data, or you lose the device, a backup file is how you get them back. Save one now and then.

---

## Install the app

You can use VaultKey in a normal browser tab, but installing it gives you an icon, a full-screen window, and the best offline behaviour.

### Android (Chrome or Edge)
1. Open the VaultKey address in Chrome.
2. Open **Settings** in VaultKey and tap **Install VaultKey**, or open the browser menu (three dots) and tap **Install app** / **Add to Home screen**.
3. Open it from the new icon on your home screen.

### iPhone or iPad (Safari)
1. Open the VaultKey address in **Safari** (not another app's browser).
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open it from the home-screen icon.

Safari may delete the saved data of websites you have not opened for a while. Adding VaultKey to the Home Screen and opening it regularly helps, but there is no published fixed schedule you can rely on. Keep an encrypted backup.

### Windows, Mac or Linux (Chrome or Edge)
1. Open the VaultKey address.
2. Click the **install icon** at the right end of the address bar (a small screen with a down arrow), or open the browser menu and choose **Install VaultKey**.
3. It opens in its own window and appears in your Start menu or Applications folder.

### Firefox and Safari on a Mac
These browsers cannot install web apps in the same way. VaultKey still works in a tab.

---

## First-time setup
1. Open VaultKey. On the first screen, choose a **Master password**. Tap **Suggest a passphrase** if you want VaultKey to pick seven random words for you.
2. Type it again, then tap **Create my vault**. This takes a moment.
3. **Save your recovery key.** Tap **Copy recovery key** or **Download as a file**, and keep it somewhere safe that is not this device. Then type the last four characters of the key to prove you saved it, and tap **Continue**. A plain checkbox was too easy to click without saving anything.

VaultKey needs at least 12 characters and a strength rating of "Okay" or better.

> **Beta address:** the address may change. Use fake data only, and keep an up-to-date encrypted backup of anything you would miss. Help explains how to move safely.

## Everyday use

### Add an item
1. In the **Vault** tab, tap **Add item** and pick what it is: a login, secure note, card, identity or Wi-Fi network. The steps below are for a login; the other types show the fields that fit them.
2. Give it a **Title**. Fill in the username and website if you like.
3. Tap **Generate** to make a strong password, or type your own. A meter shows how strong it is.
4. Optional: choose **Remind me to change this password** and how often. Add tags (like "work") separated by commas.
5. Optional: tap **Add a field** for anything else, such as a PIN. Tick **Hide this value** to keep it covered until you ask for it.
6. Tap **Save**.

### Find and use a password
- Type in **Search**, or filter by type, category or tag. Passwords and hidden fields are never searched.
- **Quick find** works from any screen: press Ctrl K (⌘K on a Mac) or tap the magnifying glass. Enter opens an item, Shift Enter copies its password.
- Tap an entry. The password is hidden: tap **Show password** to see it, **Copy password** to copy it.
- VaultKey clears a copied value from the clipboard after 30 seconds, or the time you choose in Settings, and when it locks. It can’t promise this: the browser may refuse while you are in another app, and other apps may keep a copy.
- **Edit** changes it. **Delete** asks you to confirm, then shows **Undo** for a few seconds in case you change your mind.

### One-time codes
Some sites ask for a 6-digit code after your password. VaultKey can show it.
1. On the site, turn on sign-in with an authenticator app. When it shows a QR code, choose the link that gives you the key as text, often called "Can't scan the code?".
2. In VaultKey, open the login, tap **Edit**, paste the key under **One-time codes** and tap **Save**.
3. Type the code VaultKey shows into the site to finish. **Save the backup codes the site gives you** somewhere outside VaultKey.

- Anyone who opens your vault then has both the password and the code. For your most important accounts, such as your email, use a separate authenticator app.
- If a site refuses a code, check that your device sets its date and time automatically. Codes depend on the clock.
- If you change the key on two devices before they sync, the newest is used and the other is kept as **Earlier one-time code secret**.

### The Generator tab
Make a password or a passphrase of any length, choose which kinds of characters to use, avoid look-alike characters, and tap **Generate** then **Copy**.
Under it, **Check a password** rates one you type (it is not saved), and **Hash some text (advanced)** is a tool for developers.

### Reminders
- The **Reminders** tab lists what is **Overdue**, **Due soon** and **Coming up**. **Add a reminder** sets one for a saved password, and **Edit** changes or removes it. A number on the tab and a notice at the top of the Vault tell you when something is due.
- Tap **Change password for ...**. VaultKey suggests a new password. **Change it on the website first**, then tap **Save new password**. The old one is kept in the entry's history.
- Settings has **Tell me when passwords are due** for a short notification (it never names a password).

### Locking
VaultKey locks by itself after a few minutes without use, after 12 hours however much you use it (change both in Settings), and when you close it. A computer that wakes from sleep counts the time it slept. Use **Lock** in the navigation, or **Lock now** in Settings, to lock immediately.

### Password health
**Password health** shows how many of your passwords have nothing to fix, as a percentage. It is a count, not a promise that you are safe. It lists problems it found (weak, reused and missing passwords) apart from suggestions, such as an old password or a card about to expire. It looks only at what you saved. It can’t tell whether a password has leaked, and it never changes anything for you.

### Look and movement
VaultKey has one look, dark emerald. Turn off movement with **Reduce motion** under **Motion** in Settings. On a computer, **Icons only** at the bottom of the sidebar makes it narrow, and **Show names** makes it wide again.

### Erase this device
If you want to remove VaultKey from this browser completely:

- **Unlocked:** Settings → **Erase all data on this device**.
- **Locked:** **Erase this device**.

Both are permanent and ask you to type **ERASE**. The lock-screen path also asks you to confirm you have no backup you still need. If the tab has been unlocked for more than two minutes, the unlocked path asks for your master password again. A backup offer appears first.

It removes the encrypted vault, its settings, backup dates, the app cache and the offline worker from this browser. It does **not** remove backup files, copies in cloud folders or anywhere else, passkeys kept by your operating system or password manager, or anything you copied into another app. It also does **not** uninstall VaultKey: if you added it to your Home Screen or app list, the icon stays until you remove it there. If you might want the vault back, save a backup first.

The first reload after erasing needs a network connection because the offline worker was removed. If VaultKey is installed, open it with internet the first time; an installed app opened offline may show the browser's error page instead of VaultKey. VaultKey registers the worker again and stays installable. If the erase is interrupted (for example the tab closes), VaultKey finishes it the next time it opens. If another tab is open, it locks and says the vault was erased in another tab.

**iPhone and iPad:** depending on the iOS version, a Home Screen app can keep storage separate from Safari tabs. If you used VaultKey in both places, erase or clear its data in both.

**Passkeys:** VaultKey deletes its stored reference only. Delete the passkey itself in your device settings if you want it gone: iPhone/iPad **Settings → Passwords**; Android **Google Password Manager** or Chrome; Windows **Settings → Accounts → Passkeys**; macOS **System Settings → Passwords**. Labels vary by version.

If the erase cannot finish, the screen says so, offers **Try again**, and explains how to clear this site's data in your browser settings. VaultKey never claims success unless it has read the storage back and found it empty.

### Help, and which address you are on
The **?** button is on every screen, including setup and the lock screen. It explains the three things to understand, how backups and recovery work, the known limitations, and **The address you are using**. Check that address before typing your master password: a copy of the app at a different address cannot read your vault, but it can try to trick you into typing your password there.

---

## Backups and other devices (Settings → Backup and sync)

### Save a backup file
Tap **Save a backup file**. Put the file somewhere you trust, such as your cloud drive. It is locked with your master password and recovery key. Anyone who gets it could try to guess your master password, so keep it private.

### Move to another password manager
**Export as CSV** in Settings writes every item to a file that other apps can read. **The file is not encrypted**, so VaultKey asks for your master password first. Delete the file, and empty the bin, as soon as you have imported it. For keeping a copy, use an encrypted backup instead.

### Use a new phone or computer, or recover after your browser cleared its data
1. Install and open VaultKey. On the first screen tap **Restore from a backup**.
2. Choose the file and enter the master password you used when it was made. If you have changed it since, tick **Use my recovery key instead**.

### Keep two devices in step
- **On Chrome or Edge on a computer:** tap **Choose sync file** and pick a file inside your cloud folder (Dropbox, OneDrive, iCloud Drive, Google Drive). Tap **Sync now** whenever you want. Sync one device at a time, and let your cloud finish uploading before you sync another.
- **If you changed the same item on both devices,** the newest version stays. If the older one had different notes, or a different title, user name, website or extra field, it is saved next to it as **… (other version)**. Copy over what you need, then delete it.
- **Update VaultKey on every device before you sync.** Version 1.0.0-beta.2 doesn’t know item types or extra fields, and saving such an item there removes them.
- **Anywhere else:** save a backup into your cloud folder, and on the other device use **Merge a backup file**. Newer changes win, deletions carry over, and if the same password was changed on both devices, the older one is kept in that entry's history.

### Automatic backups
- After choosing a sync file, turn on **Automatically back up to this file** and pick 6, 12, 24, or 72 hours.
- VaultKey writes an encrypted snapshot to that same file while the app is open and unlocked. It never prompts, never sends data over the network, and cannot run after the app closes. Keep occasional manual backup files too.
- **Backup status** shows the last backup time, the next automatic backup time, and the last scheduled result. That status stays on this device and never contains passwords or file contents.

### Browser storage, eviction and persistence
VaultKey lives in this browser's storage. The browser may clear it when the device is low on space or after the app has not been opened for a long time.

- After setup, a restore or the first backup, VaultKey asks the browser for **persistent storage**. Settings shows whether it was granted. Persistent storage makes clearing **less likely**, not impossible.
- If it was not granted, Settings and the backup screen show a stronger warning when no recent backup is recorded. Save a backup.
- **Silent disappearance cannot be detected.** If the vault is gone when VaultKey opens, it looks exactly like a first run. An encrypted backup is the only way back.
- **iPhone and iPad:** add VaultKey to the Home Screen, open it regularly, and keep an up-to-date backup. Safari may clear data for web apps you do not use; there is no published fixed schedule to rely on. A Home Screen app can keep storage separate from Safari tabs, so check both if you used both.
- **Android:** installing VaultKey from the browser menu can make its storage more durable, and an installed app is easier to open regularly. Android may still clear app storage when space runs low or the app is unused for a long time. Keep an up-to-date backup.

## Security (Settings → Security)
- **Change master password.** Your passwords are not re-encrypted. Your other devices ask for the new one after they next sync.
- **Make a new recovery key.** Use it if the old one was lost or seen by someone. The old key stops working.
- **Unlock with this device (fingerprint, face or device PIN).** Faster than typing. It works on this device only, and the master password always still works.
- **Make a new vault key.** Use it only if you think your master password was seen **and** someone may have a copy of your data (for example a backup file). It locks everything again with a brand-new key. Your other devices and old backup files will stop working with this vault: delete them, then use **Replace from backup** on each device.

## Moving to a new address (beta)

The beta may run on an address that later changes. Your data and passkeys belong to the exact address, so a move means restoring from a backup:

1. At the **old** address, save a fresh backup file and keep it.
2. Open the **new** address from the project README or a bookmark, never from a link in a message.
3. Choose **Restore from a backup** and restore it. Your master password and recovery key still work.
4. Turn on device unlock (passkey) again at the new address. Passkeys do not move.
5. Only then clear the old address's site data, and delete the backup once you are sure.

Full details: [DOMAIN_MIGRATION.md](DOMAIN_MIGRATION.md).

## Privacy

There are no accounts, no analytics and no third-party requests. Your vault stays encrypted on this device and in the files you choose. The full note is [PRIVACY.md](../PRIVACY.md).

## If something goes wrong
| Problem | What to do |
|---|---|
| I forgot my master password | On the lock screen tap **I forgot my password**, enter your recovery key, and choose a new master password. |
| I lost the recovery key but I am still signed in | Settings → Security → **Make a new recovery key**. |
| I forgot the master password **and** lost the recovery key | Your passwords cannot be recovered. That is the price of nobody else being able to read them. Restore an older backup only works with the password it had. |
| My data disappeared | Browsers can clear site data, and VaultKey cannot detect that it happened. Restore from your latest backup (first screen: **Restore from a backup**). |
| I want to remove VaultKey from this device | Settings → **Erase all data on this device**, or the lock screen → **Erase this device**. Backups and device passkeys are not removed. |
| I erased, but the VaultKey icon is still there | Erasing data does not uninstall the app. Remove the icon or app from your Home Screen or app list. |
| The installed app shows an error right after erasing | The offline copy was removed on purpose. Open VaultKey once with an internet connection; it registers the offline worker again and stays installable. |
| A file is "damaged or has been changed" | VaultKey refuses it on purpose. Use another copy. |
| It says a copy is older than one it has seen | A cloud service may have restored an old version. Merging it will not remove anything newer. Choose **Merge anyway** only if you trust the source. |
| Notifications do not appear | Allow notifications for VaultKey in your browser or phone settings. Closed-app reminders only work in some installed apps (Chrome/Edge). |
| The unlock-with-fingerprint button does not appear | It must be turned on in Settings → Security on that device, and the device must support passkeys. |

## Good habits
- Use a long master password you have not used anywhere else.
- Keep the recovery key on paper, away from your device.
- Save a backup after you add important passwords.
- Keep your device's own lock screen on, and your browser up to date.
- VaultKey does not fill in websites for you. Copy and paste, and check you are on the real site.
