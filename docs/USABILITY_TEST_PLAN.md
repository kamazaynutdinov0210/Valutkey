# Usability test plan — VaultKey beta

> Status: **not run.** This is the protocol for a small, moderated test with five
> people. It is a product/usability study, not a security audit and not a
> substitute for one. Use fake data only.

## 1. Goal

Find out whether a careful non-expert can set up VaultKey, save the recovery key,
keep a backup, and get back in after forgetting the password — without losing
data or believing something that is not true.

## 2. Participants

- **Five adults**, mixed comfort with technology. At least two should not use a
  password manager today; at least two should use one.
- Mix of desktop/laptop and phone. At least one iPhone/Safari user and one
  Android/Chrome user if possible.
- Exclude anyone who has worked on VaultKey or read this plan.

Five is enough to catch the big comprehension failures; it is not a
statistically representative sample. Report it as such.

## 3. Setup

- Use the beta build at its temporary address, or a local production build.
- **Fake data only.** Provide a sheet with invented logins (for example
  `example-bank.test` / `sam@example.test` / a made-up password). Never ask a
  participant to enter a real password, recovery key or personal data.
- Fresh browser profile per participant. Clear site data between sessions.
- Record screen and audio **only with written consent**. Offer to test without
  recording.
- Have a backup file and a recovery key ready for the “forgot password” task, but
  let the participant create their own vault first.

## 4. Rules for the moderator

1. Give the task, then stay quiet. Do not point at controls or finish sentences.
2. If someone is stuck for more than 60 seconds, ask “What are you thinking?” and
   only then give the smallest hint. Record that a hint was needed.
3. Never type for the participant.
4. Ask them to think aloud, but do not correct what they say.
5. Stop immediately if they are about to enter real personal data.
6. Do not explain security claims; note where they are confused instead.

## 5. Consent note (read aloud, then get written consent)

> “We are testing VaultKey, a beta password manager, to see whether it is easy to
> understand. This is not a test of you. Please use only the fake data on the
> sheet. With your permission we will record the screen and your voice; you can
> ask us to stop or delete the recording at any time. Do not enter any real
> password or personal information. The app is a beta and has not been
> independently audited, so treat it as experimental.”

## 6. Tasks

Give one task at a time. Note start/end time, completion, hints and quotes.

| # | Task | What success looks like |
|---|---|---|
| T1 | “Set up VaultKey and save the recovery key somewhere you could find it again.” | Creates a vault; understands the key is shown once; proves it; can say where they put it |
| T2 | “Add the login from the sheet, then find it and copy the password.” | Adds the item, finds it, copies; notices the countdown or clear behaviour |
| T3 | “Save a backup and tell me where it is.” | Saves a file and can say where it went |
| T4 | “Pretend you forgot your master password. Use the recovery key to get back in.” | Uses “I forgot my password”, sets a new password, unlocks |
| T5 | “You deleted the bank login by mistake. What would you do?” | Finds Undo, or explains a safe recovery path |
| T6 | “How would you find out which web address this is, and whether it is the real VaultKey?” | Opens Help, finds the address and the phishing guidance |
| T7 | “The address is changing. What would you do to keep your data?” | Describes backup → restore at new address → re-enable device unlock |
| T8 | “You are giving this computer to someone else. Show me how you would remove VaultKey from it. Then tell me what VaultKey will **not** remove.” | Finds Settings → Erase (or the lock-screen entry), understands it is permanent, saves a backup first if they want the vault, and names at least one thing not removed: backup files, cloud copies, device/OS passkeys, copied data, browser history or other devices |
| T8 (phone variant) | “You are giving this phone to someone else. Show me how you would remove VaultKey from it, including the Home Screen icon.” | Uses the lock-screen or Settings entry, understands that erasing data does not uninstall the icon/app, and knows the first launch needs internet |

Optional follow-up questions:

- What did you think the recovery key was for?
- What would happen if you lost both the password and the key?
- Did anything look like it had saved when it had not?
- Was anything you tapped too small or hard to see?

## 7. Measures

- **Task completion:** completed / completed with hint / not completed.
- **Time on task** (start → success or stop).
- **Critical errors:** any action that would lose data, expose a secret, or make
  the participant believe something false (for example thinking a backup exists
  when it does not).
- **Comprehension:** can they explain the master password, recovery key and
  backup in their own words?
- **Satisfaction:** one 1–5 rating per task, plus one overall.
- **Accessibility observations:** zoom, contrast, tap targets, keyboard only.

## 8. Pass criteria for the beta

Treat the beta as usable enough to continue only if:

- **At least 4 of 5** complete T1 (setup + recovery key) with no critical error.
- **At least 4 of 5** complete T4 (recovery) with no critical error.
- **At least 4 of 5** can say where their backup is after T3.
- **At least 4 of 5** complete T8 (device handover) and can name at least one thing the erase does **not** remove (backup files, cloud copies, OS/authenticator passkeys, copied data), and that on a phone the VaultKey icon/app is not uninstalled by erasing data. No participant should believe that erasing also deletes their backup files, passkeys or installed app.
- **No participant** believes a save or backup succeeded when it did not.
- **No participant** enters real data after being told not to (if this happens,
  stop, delete the recording and re-brief).
- No new P0 safety finding remains open.

If a criterion fails, fix the comprehension problem before inviting more people;
do not “test around” it.

## 9. Results template

Copy this table per participant.

| Field | Value |
|---|---|
| Participant | P1 |
| Device / browser | |
| Uses a password manager today? | yes / no |
| Recording consent | yes / no |
| T1 | completed / hint / not completed — time — notes |
| T2 | … | 
| T3 | … |
| T4 | … |
| T5 | … |
| T6 | … |
| T7 | … |
| T8 | … |
| Critical errors | |
| Quotes | |
| Overall rating (1–5) | |
| Accessibility notes | |

Summary section:

- Completion counts per task.
- Critical errors and where they happened.
- The three most common points of confusion.
- Changes to make before the next round.
- What this round cannot tell us (five people, one build, fake data).

## 10. After the session

- Delete recordings and notes that contain anything unexpected, as agreed in
  consent.
- Clear the browser profile used for the test.
- File findings in the issue tracker without personal data.
- Update `docs/UX_SAFETY_REVIEW.md` with what was learned.
