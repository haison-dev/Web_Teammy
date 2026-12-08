SELECT COUNT_BIG(*) AS conflicting_memberships,
       COUNT(DISTINCT g.group_id) AS affected_groups
FROM teammy.group_members m
JOIN teammy.groups g ON g.group_id = m.group_id
JOIN teammy.semesters s ON s.semester_id = g.semester_id
JOIN teammy.users u ON u.user_id = m.user_id
WHERE s.is_active = 1 AND g.status <> 'closed' AND m.status IN ('member', 'leader')
  AND (u.major_id IS NULL OR g.major_id IS NULL OR u.major_id <> g.major_id);
