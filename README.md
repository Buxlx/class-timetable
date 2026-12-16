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
| `test/read-schedule.test.mts` | Tests for the function with Google mocked. Run `npm test` (Node 22.6+) |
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

## Notes

- Calendar download on iPhone uses the share sheet (Calendar → Add All). If a particular iPhone browser blocks it, the page offers copy-and-paste text for a `timetable.ics` file.
- Reading pictures is only as good as the picture. Students check each course in step 2 before building.
- Always check the result against your department's official timetable before registering.
