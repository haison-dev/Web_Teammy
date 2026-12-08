-- Có thể chạy trước migration. Chỉ trả số lượng.
SELECT refs.field_name, COUNT_BIG(*) AS missing_user_references
FROM (
    SELECT 'user_reports.target_user_id' AS field_name, target_user_id AS user_id FROM teammy.user_reports
    UNION ALL SELECT 'user_reports.target_id (user)', target_id FROM teammy.user_reports WHERE target_type = 'user'
    UNION ALL SELECT 'user_reports.resolved_by', resolved_by FROM teammy.user_reports
    UNION ALL SELECT 'banned_terms.created_by', created_by FROM teammy.banned_terms
    UNION ALL SELECT 'user_sanctions.created_by', created_by FROM teammy.user_sanctions
    UNION ALL SELECT 'user_sanctions.revoked_by', revoked_by FROM teammy.user_sanctions
) refs
WHERE refs.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teammy.users u WHERE u.user_id = refs.user_id)
GROUP BY refs.field_name;

SELECT COUNT_BIG(*) AS snapshots_to_clear
FROM teammy.user_reports r
WHERE r.target_type = 'post' AND r.content_snapshot IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM teammy.recruitment_posts p WHERE p.post_id = r.target_id AND p.status <> 'removed');
