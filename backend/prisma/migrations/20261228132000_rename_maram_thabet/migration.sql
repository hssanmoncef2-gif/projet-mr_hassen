BEGIN;

UPDATE "Doctor"
SET "firstName" = 'Maram', "lastName" = 'Thabet', "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" IN ('doc_maramrabet', 'doc_maramthabet')
   OR split_part(lower("email"), '@', 1) IN ('maramrabet', 'maramthabet');

UPDATE "User"
SET "firstName" = 'Maram', "lastName" = 'Thabet', "updatedAt" = CURRENT_TIMESTAMP
WHERE "type" = 'STAFF'
  AND (
    "id" IN ('user_maramrabet', 'user_maramthabet')
    OR split_part(lower("email"), '@', 1) IN ('maramrabet', 'maramthabet')
    OR "id" IN (
      SELECT "userId" FROM "Doctor"
      WHERE "id" IN ('doc_maramrabet', 'doc_maramthabet')
         OR split_part(lower("email"), '@', 1) IN ('maramrabet', 'maramthabet')
    )
  );

COMMIT;
