-- Keep the existing doctor and appointments, replacing only specialty links.
BEGIN;

DELETE FROM "_DoctorToSpecialty" AS link
USING "Doctor" AS doctor, "Specialty" AS general
WHERE link."A" = doctor."id"
  AND (doctor."id" = 'doc_medalitrad' OR lower(doctor."email") = 'medalitrad@carevia.com')
  AND general."slug" = 'general-medicine'
  AND link."B" <> general."id";

INSERT INTO "_DoctorToSpecialty" ("A", "B")
SELECT doctor."id", general."id"
FROM "Doctor" AS doctor
CROSS JOIN "Specialty" AS general
WHERE (doctor."id" = 'doc_medalitrad' OR lower(doctor."email") = 'medalitrad@carevia.com')
  AND general."slug" = 'general-medicine'
ON CONFLICT ("A", "B") DO NOTHING;

COMMIT;
