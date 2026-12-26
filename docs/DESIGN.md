# KaamSathi design direction

One visual system for web, admin, Android and iOS. Name, colours and copy style live here so
that a rename of the working title is a small change.

**Purpose.** Help a student see the next piece of work, and a customer see what happens next.
**Tone.** Calm, practical, trustworthy. Plain words, short labels, no marketing copy in the app.
**Memorable detail: the work ticket.** Every booking or shift is drawn as a ticket. A narrow stub
on the left shows day, date and start time in large numerals; a dashed vertical line separates it
from title, place, money and status. Use it for lists and at the top of detail screens. Never nest
cards inside it.

## Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| background | #F5F7F6 | #101513 | page |
| surface | #FFFFFF | #1A211E | tickets, sheets, inputs |
| ink | #17211D | #EAF0ED | main text |
| ink-muted | #56635D | #A3B0AA | secondary text |
| line | #D5DDD9 | #33403A | borders, ticket perforation |
| primary | #0F6B4F | #5CC9A2 | main action (text on it: #FFFFFF / #08261C) |
| marigold | #F2B22E | #F2B22E | ticket stub for upcoming work; always ink #17211D on top |
| info | #2B5C9E | #8DB7EE | in progress |
| danger | #B3322B | #F0938C | cancel, errors |

- Type: system fonts on mobile. Web uses "Mukta" (Latin and Devanagari) through @fontsource, never a
  CDN. Tabular numerals for time and money.
- Radius 10 for tickets and inputs, 8 for buttons. Spacing in steps of 4. Borders, not shadows.
- Touch targets at least 48dp / 44pt. Text contrast at least 4.5:1. Status is always words plus
  colour, never colour alone. Respect reduced motion and large text.

## Copy

- Money: integer paisa in the API, shown as `NPR 1,250` (two decimals only when paisa is not zero).
- Times are shown in Asia/Kathmandu (UTC+05:45), whatever the device zone. "Sat 3 Jan, 10:00".
- Status words: requested "Finding a student", assigned "Waiting for student", accepted "Confirmed",
  in_progress "In progress", completed "Completed", cancelled "Cancelled".
  For a student, assigned reads "Offered to you".
- Buttons name the action: "Accept gig", "Check in", "Send for review". Errors show the API's
  `error.message`, and field errors sit beside the field.
- Every list has loading, empty, error-with-retry and loaded states.
