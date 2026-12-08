-- Chỉ đếm booking cần đối soát, kể cả khi buổi hẹn đã qua.
SELECT COUNT_BIG(*) AS active_bookings_missing_availability
FROM teammy.meeting_bookings AS b
WHERE b.status IN ('pending', 'confirmed')
  AND NOT EXISTS (
      SELECT 1
      FROM teammy.mentor_availability AS a
      WHERE a.mentor_id = b.mentor_id
        AND a.start_utc = b.start_utc
  );
