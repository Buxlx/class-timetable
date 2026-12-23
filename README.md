# Class Timetable (UG)

Post your classes and venues, get pop-up alerts, download a calendar for the whole year (works on iPhone too), and build a clash-free timetable from course schedules by uploading pictures of them.

Everything a student types stays in **their own browser**. The only thing that leaves the browser is a schedule picture or text, and only when they press **Read my schedules**.

## How the Google key stays hidden

```
Visitor's browser ──(pictures)──▶ /api/read-schedule  ──(your key)──▶ Google Gemini
                                   Netlify function
```

- The key lives only in a Netlify **environment variable** called `GEMINI_API_KEY`. It is never in the page, the repo, or any file visitors can download.
- The browser never talks to Google. It only talks to this site's own `/api/read-schedule`, which adds the key on the server.
- The server holds the instructions sent to Gemini, so the endpoint can't be used as a free general chatbot. It also checks the request is from this site, caps picture count and size, allows 8 reads per minute per visitor, and returns only cleaned-up course data. Google's errors are never passed back to visitors.

## Set it up (about 5 minutes)

1. **Get a key.** Google AI Studio → *Get API key*. In Google's console, set a small quota/budget cap on it so a surprise can't cost you.
2. **Put the repo on Netlify.** Netlify → *Add new project* → *Import from Git* → pick this repo. The build settings are already in `netlify.toml`.
3. **Add the key.** Netlify → *Site configuration* → *Environment variables* → *Add a variable*.
   - Key: `GEMINI_API_KEY`
   - Value: paste your key (only ever here, never in chat or code)
   - Scope: **Functions**. Turn on *Contains secret values* if you see it.
4. **Redeploy** (*Deploys* → *Trigger deploy*). Env var changes only apply to new deploys.
5. Optional: add `GEMINI_MODEL` if you want a specific Gemini model. The default is `gemini-flash-latest`.

Until step 3 is done, the page still works. The "Read my schedules" button just says the reader isn't switched on yet, and students can add courses by hand.

## Files

| Path | What it is |
| --- | --- |
| `public/index.html` | The whole page (styles and code in one file) |
| `netlify/functions/read-schedule.mts` | The server function that holds the key |
| `test/` | Tests for the key-hiding function (Google mocked) and for the logic of the extra tools. Run `npm test` (Node 22.6+) |
| `netlify.toml` | Publish folder, functions folder, security headers |

## Pop-up calendar and alerts

- **Pop-up calendar:** the *Pop-up calendar* button (top right) or the round *Calendar* button (bottom right) opens a frosted-glass calendar window. Drag it anywhere by its top bar with a mouse or finger, flick it and it glides, or focus the grip and use the arrow keys. It remembers where you left it. Dots mark class days, tap a day to see that day's classes, and Esc closes it.
- **Alerts:** class alerts can be dragged too, and the next alert shows up where you left the last one.
- If a visitor has "reduce motion" turned on, the gliding and animation are switched off.

## Watery date and time pickers

Every date field (semester start and end, calendar period) and every time field (class start and end, and the session times in the course planner) opens its own water-themed picker instead of the browser's plain one. The browser's pickers can't be styled, so these are built into the page.

- **Calendar:** aqua glass with a moving wave along the top, rising bubbles, and rings that spread out from where you tapped. The chosen day is a glossy droplet. Tap the month name to jump to a month or year.
- **Clock:** a watery dial. Tap or drag the hand to an hour, it moves on to the minutes by itself, then choose AM or PM and press OK.
- **Phones:** the picker slides up from the bottom as a sheet with big touch targets. On larger screens it opens next to the field.
- **Keyboard:** arrow keys, PageUp/PageDown and Enter work in both, and Esc closes. Both are labelled for screen readers.
- A real date or time input stays hidden under each button and keeps the value, so the rest of the page reacts exactly as before. With "reduce motion" on, the animation is switched off.

## Water that moves with your phone

While a date or time picker is open, the water inside it reacts to the phone's motion sensors.

- **Tilt:** the water leans the way gravity pulls on the phone and sloshes to a stop, with a little overshoot like real water. It keeps about a third of the card filled at every angle, upside down included, and sits level when the phone lies flat on a table. Landscape works too.
- **Shake:** a hard shake kicks up taller waves, spreads two ripples out from the water line and sends a burst of bubbles up. Gentle movement is ignored, and a quick double shake counts as one splash.
- **Light:** a soft glint and the shimmer on the water slide as you tilt, and the bubbles rise toward true "up".
- **Switch:** a small round button between the footer buttons turns it off and on. It remembers your choice. It only appears on devices that actually send motion readings, so on a laptop you never see it.
- **iPhone:** the first time you open a picker, Safari asks whether the page may use motion and orientation. Tap *Allow*. Safari may ask again on a later visit. If it was declined, reload the page and tap *Allow* next time. The pickers work normally either way. The page needs to be served over https, which Netlify does by default.
- **Respectful by default:** "reduce motion" switches all of it off, with no sensors read. The sensors are only listened to while a picker is open and are released when it closes. Nothing is sent anywhere.
- **Where it does not work:** a page shown inside another page's frame (for example a preview window) may not be allowed to read motion. Open the site on its own to try it.

What it saves in the browser: `ct.motion` (`"on"` or `"off"`), `ct.motionSeen` (this device sent a reading) and `ct.motionHint` (the first-time tip was shown). To tune it, look for `WM_FILL` (how much of the card the water fills) in `public/index.html`.

## Extra tools

A row of tools sits under the next-class banner.

- **Quick add.** Type classes the way you would text them, one per line: `STAT 111 mon wed 8-9:30 NNB 201`.
  It understands `mon-fri`, `MWF`, `T/Th`, 12 and 24 hour times and "2pm for 3 hours", and shows a preview
  (with duplicate and clash warnings) before anything is saved. `/#add` opens it.
- **Share.** Send your timetable as a link (WhatsApp, share sheet or copy). The classes travel inside the
  link after the `#`, so nothing is uploaded and there is no account. The person who opens it ticks the
  classes to add. Save friends to see when everyone is free and download a study block for your calendar.
- **Now.** A water tank that is full before your first class and drains as you sit through the day, with the
  countdown, venue and directions. `/#now` opens it. It can keep the screen on and lean with your phone.
- **Alarms.** Pops up after you add your first class of a visit (with a "don't open again" box). Download the
  calendar file and see exactly what is in it first, set the alarms in your Clock app from a ready list, add
  classes through Google Calendar's own site, turn on optional notifications (tap one for directions), and
  save or print a copy of the week.
- **Works offline and installs.** After one visit the page opens with no internet, and it can be added to the
  home screen. Pages are fetched from the network first, so a new deploy shows up on the next visit.
  `/?nosw=1` removes the offline copy.

## Publish it from GitHub

In Netlify: Project configuration, Developer settings, Continuous deployment, Repository, then Link
repository, and pick this repo (branch `main`, no build command; `netlify.toml` already sets the folders).
Every push then deploys by itself, including the schedule reader.

## Notes

- Calendar download on iPhone uses the share sheet (Calendar → Add All). If a particular iPhone browser blocks it, the page offers copy-and-paste text for a `timetable.ics` file.
- Reading pictures is only as good as the picture. Students check each course in step 2 before building.
- Always check the result against your department's official timetable before registering.
