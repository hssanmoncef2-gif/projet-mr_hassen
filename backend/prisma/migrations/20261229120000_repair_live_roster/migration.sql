-- Repair legacy hosted accounts without deleting appointments or patients.
UPDATE "Doctor" SET "email" = 'maramthabet@carevia.com', "firstName" = 'Maram', "lastName" = 'Thabet', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'doc_maramrabet';
UPDATE "User" SET "email" = 'maramthabet@carevia.com', "firstName" = 'Maram', "lastName" = 'Thabet', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'user_maramrabet';

UPDATE "Doctor" SET "email" = 'mariemjmal@carevia.com', "firstName" = 'Mariem', "lastName" = 'Jmal', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'doc_maryemjmal';
UPDATE "User" SET "email" = 'mariemjmal@carevia.com', "firstName" = 'Mariem', "lastName" = 'Jmal', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'user_maryemjmal';

UPDATE "Doctor" SET "email" = 'nourhouda@carevia.com', "firstName" = 'Nour', "lastName" = 'Houda', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'doc_nourhouda';
UPDATE "User" SET "email" = 'nourhouda@carevia.com', "firstName" = 'Nour', "lastName" = 'Houda', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'user_nourhouda';

UPDATE "Doctor" SET "email" = 'medalitrad@carevia.com', "firstName" = 'Med Ali', "lastName" = 'Trad', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'doc_medalitrad';
UPDATE "User" SET "email" = 'medalitrad@carevia.com', "firstName" = 'Med Ali', "lastName" = 'Trad', "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = 'user_medalitrad';

INSERT INTO "WeeklySchedule" ("id", "doctorId", "dayOfWeek", "startMinute", "endMinute", "breakStartMinute", "breakEndMinute", "updatedAt")
SELECT d."id" || '-weekly-' || h.day, d."id", h.day, h.start_minute, h.end_minute, h.break_start, h.break_end, CURRENT_TIMESTAMP
FROM "Doctor" d
CROSS JOIN (VALUES
  (1, 480, 1080, 750, 810), (2, 480, 1080, 750, 810),
  (3, 480, 1080, 750, 810), (4, 480, 1080, 750, 810),
  (5, 480, 1080, 750, 810), (6, 540, 780, NULL, NULL)
) AS h(day, start_minute, end_minute, break_start, break_end)
WHERE d."id" IN ('doc_maramrabet', 'doc_maryemjmal', 'doc_nourhouda')
ON CONFLICT ("doctorId", "dayOfWeek") DO NOTHING;
