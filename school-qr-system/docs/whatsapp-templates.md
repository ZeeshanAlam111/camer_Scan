# WhatsApp Message Templates — Submission Spec

Both templates need to be created and submitted for approval in
**Meta Business Manager → WhatsApp Manager → Message Templates** before
`sendWhatsAppTemplate()` will work in production. Approval typically takes
anywhere from a few hours to a few days — submit these as early as possible,
independent of dev progress on everything else.

For each template below: category, exact body text (with `{{1}}`, `{{2}}`…
placeholders in Meta's required format), and which code parameter fills each
slot — so what you paste into Business Manager matches what the code sends
byte-for-byte.

---

## 1. `student_registration_confirmation`

**Category:** Utility
**Language:** English (`en`) — add more languages later if needed; each
language variant needs separate approval.

**Body:**
```
Hi {{1}}, {{2}} has been successfully registered at our school. Subjects enrolled: {{3}}. Total fee due: {{4}}. Thank you.
```

**Parameter mapping** (must match the order in
`functions/src/http/registerStudent.ts`):

| Placeholder | Value | Source |
|---|---|---|
| `{{1}}` | Parent's name | `input.parentName` |
| `{{2}}` | Student's name | `input.fullName` |
| `{{3}}` | Number of subjects | `String(input.subjectIds.length)` |
| `{{4}}` | Fee amount | `input.feeAmount.toFixed(2)` |

**Sample submission text for Meta's review** (fill the placeholders with
realistic example values, as Meta requires for approval):
```
Hi Sana Malik, Ayaan Malik has been successfully registered at our school. Subjects enrolled: 5. Total fee due: 8500.00. Thank you.
```

---

## 2. `weekly_attendance_report`

**Category:** Utility
**Language:** English (`en`)

**Body:**
```
Weekly Attendance Report — {{1}}

{{2}}
```

**Parameter mapping** (from `functions/src/scheduled/weeklyTeacherReport.ts`):

| Placeholder | Value | Source |
|---|---|---|
| `{{1}}` | Teacher's name | `teacher.fullName` |
| `{{2}}` | The full multi-line report body | `reportBody` |

**Important constraint:** WhatsApp template parameters **cannot contain
newline characters** in some template configurations — test this during
submission. If Meta rejects multi-line content in `{{2}}`, the fallback is
to flatten `reportBody` with `" | "` separators instead of `\n` before
sending. If that happens, update the join in
`weeklyTeacherReport.ts`:
```ts
const reportBody = reportSections.join(" | ");
```
and keep this doc in sync.

**Sample submission text:**
```
Weekly Attendance Report — Mr. Ahmed Raza

Grade 8 - Section A (09:00-10:00) | Mon (2026-08-03): 32/35 present | Wed (2026-08-05): 30/35 present | Grade 10 - Section C (11:00-12:00) | Tue (2026-08-04): 28/30 present
```

---

## Checklist before submitting

- [ ] Confirm the WhatsApp Business Account is verified (Meta requires
      business verification before templates can send to non-test numbers)
- [ ] Confirm the sending phone number is added and verified
- [ ] Get explicit opt-in consent from parents (and teachers, though
      arguably implied by employment — check locally what's required) to
      receive WhatsApp messages, and record it — Meta and WhatsApp policy
      require this for business-initiated template messages
- [ ] Submit both templates above
- [ ] Once approved, set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` as
      Firebase Functions secrets (see main README)
- [ ] Send one test message to a real number in each flow before going live
