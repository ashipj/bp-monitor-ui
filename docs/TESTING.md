# Testing

## Automated tests

```powershell
npm run typecheck
npm test
```

| File | Covers |
|---|---|
| `src/rules/__tests__/validation.test.ts` | Section 5 validation V1–V17, the exact message texts, edge cases |
| `src/rules/__tests__/rules.test.ts` | Section 5 slots, out-of-range, night summary (every row), morning check, pause active, medicine status |
| `src/rules/__tests__/aggregation.test.ts` | Section 5 aggregation (morning, night, noon, daily), gaps, rounding (0.5 up), segments |
| `src/rules/__tests__/ist.test.ts` | IST date helpers, the `+05:30` format, day labels |
| `src/entry/notifications/__tests__/planReminders.test.ts` | `planReminders`: 7-day plan, morning reading exists, night reading exists (medicine-only), pause-active dates, custom times, IST date edges; snooze count, limits and actions |
| `src/entry/__tests__/settings.test.ts` | Reminder time limits (morning before 11:00, night no later than 20:30) |
| `src/api/__tests__/client.test.ts` | Every route's method and path, `x-app-key`, no `Content-Type` without a body, every status in 6.3/6.4, timeout, offline |

The night summary and morning check are backend jobs. Their pure rules are mirrored in
`src/rules/checks.ts`, so the shared section 5 cases run in both projects.

## Manual test checklist (on the phones)

Use the real backend. Delete test readings afterwards. Tick each item.

### Entry: form and validation (4.1)
- [ ] The app opens straight to the form, with no login.
- [ ] Empty upper and lower numbers: "Please enter the upper number (systolic)." and "Please enter the lower number (diastolic)."
- [ ] Upper 89 and 251: "The upper number (systolic) must be between 90 and 250."
- [ ] Upper 90 and 250 are accepted (the limits).
- [ ] Lower 39 and 111: "The lower number (diastolic) must be between 40 and 110."
- [ ] Lower 40 and 110 are accepted.
- [ ] 100/101: "The lower number can't be higher than the upper number." 100/100 is accepted.
- [ ] Pulse 19 and 201: "The pulse must be between 20 and 200." Pulse 20, 200 and empty are accepted.
- [ ] Time: pick a time later than now: "The time can't be in the future."
- [ ] Time can be set back to earlier today; the saved reading shows that time.
- [ ] A valid reading shows "Saved", clears the form and appears in Today's readings, in time order.
- [ ] Bigger text: Settings > Text size > Medium-large makes the text larger.

### Out-of-range alerts (4.3): viewer receives a push
Enter each reading, check for the alert, then delete it.
- [ ] 150/90 → no alert. 151/90 → alert. 150/91 → alert.
- [ ] 110/60 → no alert. 109/60 → alert. 110/59 → alert.
- [ ] 120/80 pulse 50 and pulse 100 → no alert. Pulse 49 and pulse 101 → alert.
- [ ] The alert reads like "162/95, pulse 88 — Mon 30 Nov, 08:15". Without a pulse there's no ", pulse" part.
- [ ] Mom never sees a warning.

### Slots (4.2)
- [ ] Readings at 10:59, 11:00, 16:59 and 17:00 show in the viewer under the right slot (morning/noon/night in the table and the Today card).

### Reminders (10.2)
- [ ] Morning reminder at 07:00: "Time to measure your morning BP".
- [ ] After a morning reading is saved, today's morning reminder doesn't ring.
- [ ] Opening the app clears a shown morning reminder.
- [ ] Night reminder at 20:00: "Measure your night BP and take your medicines", with **Taken** and **Snooze 30 min**.
- [ ] After a night reading is saved, the night reminder says "Take your night medicines".
- [ ] Snooze once → rings again after 30 min, still with Snooze.
- [ ] Snooze twice → the third ring has no Snooze button and can't be swiped away.
- [ ] Settings: morning 11:00 is rejected; night 20:31 is rejected; 10:59 and 20:30 are accepted.
- [ ] Changing a reminder time moves the next reminder.
- [ ] After a phone restart, the next reminder still rings.

### Taken (4.6)
- [ ] Online: tap **Taken** → the notification goes away; the viewer shows Medicine "Taken".
- [ ] Offline (airplane mode): tap **Taken** → the body changes to "Could not save — check your internet and tap Taken again" and the Taken button stays. Turn the network back on, tap Taken → it succeeds.
- [ ] Tapping Taken a second time on the same day has no effect (still "Taken").

### Travel pause (4.5)
- [ ] Settings > Travel pause: the end date can't be today or earlier.
- [ ] Pause until a date → shows "BP readings paused until D MMM."
- [ ] While paused: no morning reminder; the night reminder says "Take your night medicines".
- [ ] Mom can still enter readings while paused.
- [ ] **Resume now** → BP reminders come back.
- [ ] Reminders come back on their own on the end date.

### Backend checks (4.4): viewer receives these
- [ ] 11:00, no morning reading, not paused → "Morning BP missing / No morning BP reading by 11:00."
- [ ] 11:00 with a morning reading, or paused → no push.
- [ ] 21:30, no night reading and no Taken → "Tonight's check", body "Night BP not entered." then "Night medicine not confirmed."
- [ ] 21:30, night reading but no Taken → only "Night medicine not confirmed."
- [ ] 21:30, both done, not paused → no push.
- [ ] 21:30 while paused → includes "BP readings paused until D MMM." (plus the medicine line if not taken).

### Delete
- [ ] Delete → "Delete this reading?" → Delete → it disappears from the list (and from the viewer).
- [ ] Cancel keeps it.

### Offline
- [ ] Entry, airplane mode, Submit → "Could not save. Please check your internet and try again later." Nothing is queued.
- [ ] Viewer, airplane mode → an error with **Retry**; Retry works after the network is back.

### Viewer screens (10.3)
- [ ] Opens on Home, with Today and Yesterday cards: morning and night readings or "Missing", and Medicine Taken / Missed / Pending.
- [ ] Pull to refresh updates the cards.
- [ ] Readings > Table: last 7 days by default; pulse shows "–" when empty.
- [ ] Readings > Chart: Daily average is the default; Morning, Noon and Night switch the lines; days without readings are gaps, never joined.
- [ ] Readings > Medicines: one row per date up to today.
- [ ] A From date after the To date shows an error; more than 366 days shows an error.

### Push handling (section 7)
- [ ] App closed → the alert shows in the system tray; tapping it opens Home.
- [ ] App open → the alert still shows, with the same title and body; tapping it opens Home.

### Security
- [ ] An APK built with a wrong key shows "This app is not set up correctly. Please reinstall it."
- [ ] `git status` shows no `.env.*`, `google-services.json`, keystore or APK.
