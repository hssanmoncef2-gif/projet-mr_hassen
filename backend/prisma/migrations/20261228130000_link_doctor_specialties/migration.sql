-- Match both the original clinic roster and the later account names.
INSERT INTO "_DoctorToSpecialty" ("A", "B")
SELECT doctor."id", specialty."id"
FROM "Doctor" AS doctor
JOIN "Specialty" AS specialty ON specialty."slug" = CASE
  WHEN doctor."id" IN ('doc_maramrabet', 'doc_maramthabet')
    OR split_part(lower(doctor."email"), '@', 1) IN ('maramrabet', 'maramthabet')
    THEN 'dentistry'
  WHEN doctor."id" = 'doc_nourhouda'
    OR split_part(lower(doctor."email"), '@', 1) = 'nourhouda'
    THEN 'pediatrics'
  WHEN doctor."id" IN ('doc_maryemjmal', 'doc_mariemjmal')
    OR split_part(lower(doctor."email"), '@', 1) IN ('maryemjmal', 'mariemjmal')
    THEN 'cardiology'
END
ON CONFLICT ("A", "B") DO NOTHING;
