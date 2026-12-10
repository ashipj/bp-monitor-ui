# Phone setup

## Allow installs from unknown sources (both phones)

The APKs aren't from the Play Store. When you open the APK file, Android asks for
permission:
1. Tap **Settings** in the prompt.
2. Turn on **Allow from this source** for the app you opened the APK with (Files, Chrome,
   etc.).
3. Go back and tap **Install**.

If Play Protect warns about an unknown app, tap **More details > Install anyway**.

---

## Mom's phone: BP Entry (teal icon)

### 1. First run

Open **BP Entry**. A setup screen appears:
1. **Allow notifications:** tap **Allow** when asked.
2. **Allow alarms:** usually already done, because the app has the exact-alarm
   permission. If it shows "✗ Needed", tap **Open alarm settings** and turn on
   **Allow setting alarms and reminders**.
3. **Battery:** follow the steps shown for the phone's brand (also listed below), then tap
   **Done**.

You can open this screen again from **⚙ Settings > Check reminder permissions**.

### 2. Battery optimisation, by brand

Reminders are local alarms. Many phones kill background apps, which stops reminders. Do all
the steps for your brand.

**Xiaomi / Redmi / POCO (MIUI / HyperOS)**
1. Settings > Apps > Manage apps > **BP Entry** > turn on **Autostart**.
2. Same screen > **Battery saver** > **No restrictions**.
3. Same screen > **Other permissions** > allow **Show on lock screen**.
4. Open Recent apps, long-press (or pull down) BP Entry, and tap the **lock** icon.

**Oppo / Realme / OnePlus (ColorOS / OxygenOS)**
1. Settings > Apps > App management > **BP Entry** > **Battery usage**: turn on **Allow
   background activity** and **Allow auto launch** (on some versions: **Allow foreground
   activity**).
2. Settings > Battery > **More settings** > **Optimise battery use**: set BP Entry to
   **Don't optimise**.
3. In Recent apps, tap the menu (⋮) on BP Entry and choose **Lock**.

**Vivo / iQOO (Funtouch / OriginOS)**
1. Settings > Battery > **Background power consumption management**: set BP Entry to
   **Allow high background power consumption**.
2. Settings > Apps > **Autostart**: turn on BP Entry.
3. In Recent apps, pull BP Entry down to lock it.

**Samsung (One UI)**
1. Settings > Apps > **BP Entry** > **Battery** > **Unrestricted**.
2. Settings > Battery > **Background usage limits**: make sure BP Entry isn't in
   **Sleeping apps** or **Deep sleeping apps**. You can add it to **Never sleeping apps**.

**Other phones:** Settings > Apps > BP Entry > Battery > **Unrestricted** (or **Don't
optimise**).

### 3. Notification settings

Settings > Apps > BP Entry > Notifications: keep **Reminders** on, with sound and
**pop on screen**.

### 4. Check it works

1. In ⚙ Settings, set the night reminder a few minutes from now. It must be no later than
   20:30. Lock the phone.
2. The reminder should ring on time, with **Taken** and **Snooze 30 min** buttons.
3. Set the times back to 07:00 and 20:00.

After a phone restart, reminders still work. Opening the app once a week keeps the 7-day
plan topped up. Any save, delete or Taken also refreshes it.

---

## Owner's phone: Mom's BP (indigo icon)

1. Install the APK and open **Mom's BP**. Tap **Allow** for notifications. The app
   registers for alerts when it opens.
2. Settings > Apps > Mom's BP > Notifications: keep **Alerts** on, with sound and pop on
   screen.
3. Optional, recommended on Xiaomi, Oppo and Vivo: set battery to **Unrestricted** /
   **No restrictions** so alerts aren't delayed.
4. Test it: on Mom's phone, enter **162/95**. A "BP alert" should arrive within seconds.
   Delete that reading afterwards.

Open the viewer again after reinstalling it or clearing its data, so it re-registers for
alerts.
