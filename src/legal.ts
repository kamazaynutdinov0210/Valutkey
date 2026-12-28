// The terms and the privacy notice, in one place. The app shows them in a window; the web pages are built from them too.
// PRIVACY.md is the longer version for people who read the source code.

export interface LegalSection { title: string; text?: string[]; list?: string[] }
type Place = 'app' | 'site'

/** Raise this only when the meaning changes. The day is kept on the device to remember which version someone agreed to. */
export const LEGAL_VERSION = '2026-12-27'
export const LEGAL_DATE = '27 December 2026'

export const AGE_STATEMENT = 'I am 18 or older, or my parent or guardian has read the terms and agrees to them for me'
export const TERMS_STATEMENT = 'I agree to the terms of use and have read the privacy notice'

export const terms = (place: Place): LegalSection[] => [
  { title: 'What these terms cover', text: [`These terms are between you and KAMAZAY, who makes VaultKey. They cover ${place === 'app' ? 'the VaultKey app for Windows' : 'the VaultKey app and this website'}.`] },
  { title: 'Your age', text: ['You must be 18 or older, or have a parent or guardian who has read these terms and agrees to them for you. VaultKey asks you to confirm this before you make a vault. It does not ask for your date of birth.'] },
  { title: 'The software', text: ['VaultKey is open source under the MIT licence. You may use, copy, change and share it as that licence allows, and nothing in these terms takes any of that away. Parts made by others come with their own licences.'] },
  { title: 'It is a beta', text: ['VaultKey is still being tested and has not been independently audited. Features may change. Don’t rely on it as the only place for something you can’t afford to lose.'] },
  { title: 'What you are responsible for', list: [
    'Choosing a strong master password and remembering it.',
    'Keeping your recovery key somewhere safe and separate. If you lose both, nobody can open your vault, including KAMAZAY.',
    'Saving backups. We hold no copy and cannot restore one.',
    `Keeping your ${place === 'app' ? 'computer and Windows' : 'device and browser'} secure and up to date.`,
    'Using VaultKey lawfully, for information you have the right to keep.',
  ] },
  { title: 'No warranty', text: ['VaultKey is free and provided as it is, without warranty of any kind. As far as the law allows, its authors are not liable for loss or damage that comes from using it. Nothing here takes away rights that the law gives you and that cannot be waived.'] },
  { title: 'Stopping', text: [place === 'app' ? 'You can stop at any time: erase your data in Settings, then uninstall VaultKey in Windows.' : 'You can stop at any time by erasing your data in Settings.'] },
  { title: 'Changes and questions', text: ['If these terms change, a new version of VaultKey carries the new text and the changelog says what is different. Questions are welcome as a GitHub issue. Issues are public, so leave out anything private.'] },
]

export const privacy = (place: Place): LegalSection[] => [
  { title: 'In short', text: ['VaultKey has no accounts, no analytics, no advertising and no server that stores your data. KAMAZAY never receives your vault, your master password or your recovery key.'] },
  { title: `What stays on ${place === 'app' ? 'this computer' : 'your device'}`, text: [
    `Your items, their history, your reminders and your activity list are encrypted and kept in ${place === 'app' ? 'your Windows user folder, under AppData\\Roaming\\VaultKey' : 'this browser’s storage'}. Your master password and recovery key are never stored.`,
    'A few things are kept without encryption because they are needed while the vault is locked: settings such as the lock time, the date of your last backup, the name of a sync file you chose, which version of the terms you agreed to, and events since the last unlock, such as a wrong password. None of these contain anything from your items.',
  ] },
  { title: 'What leaves it', text: [
    'Nothing from your vault, unless you choose it: a backup file you save, a sync file you put in a cloud folder, or a CSV file you export. Backups and sync files are encrypted. A CSV file is not, and VaultKey asks for your master password before making one.',
    `When you copy a password, it goes to the clipboard, where other apps may read it. VaultKey empties the clipboard after the time you choose. ${place === 'app' ? 'Windows may keep its own copy if clipboard history or clipboard sync is on.' : 'Your device may keep its own copy.'}`,
  ] },
  place === 'app'
    ? { title: 'Internet', text: [
        'The app makes no internet connections of its own, not even to look for updates. New versions are listed on GitHub.',
        'A link you click, such as the website of an item, opens in your own browser, and that site then sees your visit. If you download VaultKey from GitHub, GitHub sees the download. Windows may check a downloaded program with Microsoft before it runs.',
      ] }
    : { title: 'What the website sees', text: ['Your browser asks our web host for the app’s files. Like any website, the host can see your IP address, your browser type and the time. VaultKey sets no cookies and loads nothing from other companies.'] },
  { title: 'Children', text: ['VaultKey collects no personal information from anyone, whatever their age. Before a vault is made, someone under 18 needs a parent or guardian to agree to the terms.'] },
  { title: 'Your rights', text: ['The law may let you see, correct, move or delete the personal data someone holds about you. We hold none, so you do all of this yourself in VaultKey: open or change an item, export it, or erase it. What you write in a GitHub issue is public and is kept by GitHub.'] },
  { title: 'Deleting your data', text: [
    place === 'app'
      ? 'Choose “Erase all data” in Settings before you uninstall. Uninstalling alone leaves the encrypted vault in your user folder, so it is still there if you install VaultKey again.'
      : 'Choose “Erase all data” in Settings. That clears this browser only.',
    'Backups, exported files and copies on other devices are yours to delete. We have no copy.',
  ] },
  { title: 'Questions and changes', text: ['Ask on GitHub. Issues are public, so leave out anything private. If data handling changes, this notice and the changelog will say so.'] },
]

/** For the web pages, which are plain HTML. The text above is ours and has no markup in it. */
export const legalHtml = (sections: LegalSection[]): string =>
  sections.map(({ title, text = [], list }) => `<h2>${title}</h2>${text.map((t) => `<p>${t}</p>`).join('')}${list ? `<ul>${list.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}`).join('\n        ')
