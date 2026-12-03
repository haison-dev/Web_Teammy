using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class NormalizeGroupMentors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "group_mentors",
                schema: "teammy",
                columns: table => new
                {
                    group_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    user_id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    is_primary = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_group_mentors", x => new { x.group_id, x.user_id });
                    table.ForeignKey(
                        name: "FK_group_mentors_groups_group_id",
                        column: x => x.group_id,
                        principalSchema: "teammy",
                        principalTable: "groups",
                        principalColumn: "group_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_group_mentors_users_user_id",
                        column: x => x.user_id,
                        principalSchema: "teammy",
                        principalTable: "users",
                        principalColumn: "user_id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_group_mentors_group_id",
                schema: "teammy",
                table: "group_mentors",
                column: "group_id",
                unique: true,
                filter: "[is_primary] = 1");

            migrationBuilder.CreateIndex(
                name: "IX_group_mentors_user_id",
                schema: "teammy",
                table: "group_mentors",
                column: "user_id");

            BackfillAndBridge(migrationBuilder);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER IF EXISTS teammy.trg_groups_legacy_mentors; DROP TRIGGER IF EXISTS teammy.trg_group_mentors_legacy_projection;");
            migrationBuilder.DropTable(
                name: "group_mentors",
                schema: "teammy");
        }

        // Giữ cột cũ tương thích với API đang chạy trong khi mã mới chỉ truy cập bảng quan hệ.
        private static void BackfillAndBridge(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                WITH rows AS (
                    SELECT g.group_id, g.mentor_id AS user_id, -1 AS priority
                    FROM teammy.groups AS g WHERE g.mentor_id IS NOT NULL
                    UNION ALL
                    SELECT g.group_id, TRY_CONVERT(uniqueidentifier, j.value), TRY_CONVERT(int, j.[key])
                    FROM teammy.groups AS g
                    CROSS APPLY OPENJSON(CASE WHEN ISJSON(g.mentor_ids) = 1 THEN g.mentor_ids ELSE N'[]' END) AS j
                ), distinct_rows AS (
                    SELECT r.group_id, r.user_id, MIN(r.priority) AS priority
                    FROM rows AS r JOIN teammy.users AS u ON u.user_id = r.user_id
                    GROUP BY r.group_id, r.user_id
                )
                INSERT INTO teammy.group_mentors (group_id, user_id, is_primary)
                SELECT group_id, user_id, CASE WHEN ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY priority, user_id) = 1 THEN 1 ELSE 0 END
                FROM distinct_rows;
                """);

            CreateTrigger(migrationBuilder, """
                CREATE TRIGGER teammy.trg_group_mentors_legacy_projection ON teammy.group_mentors
                AFTER INSERT, UPDATE, DELETE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF TRIGGER_NESTLEVEL(OBJECT_ID(N'teammy.trg_groups_legacy_mentors')) > 0 RETURN;
                    UPDATE g SET mentor_id = source.primary_id,
                        mentor_ids = CASE WHEN source.mentor_list IS NULL THEN NULL ELSE N'[' + source.mentor_list + N']' END
                    FROM teammy.groups AS g
                    JOIN (SELECT group_id FROM inserted UNION SELECT group_id FROM deleted) AS changed ON changed.group_id = g.group_id
                    OUTER APPLY (
                        SELECT (SELECT TOP (1) gm.user_id FROM teammy.group_mentors AS gm
                                    WHERE gm.group_id = g.group_id ORDER BY gm.is_primary DESC, gm.user_id) AS primary_id,
                               STRING_AGG(CONVERT(nvarchar(max), N'"' + CONVERT(nvarchar(36), m.user_id) + N'"'), N',')
                                   WITHIN GROUP (ORDER BY m.is_primary DESC, m.user_id) AS mentor_list
                        FROM teammy.group_mentors AS m WHERE m.group_id = g.group_id
                    ) AS source;
                END;
                """);

            CreateTrigger(migrationBuilder, """
                CREATE TRIGGER teammy.trg_groups_legacy_mentors ON teammy.groups
                AFTER INSERT, UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF TRIGGER_NESTLEVEL(OBJECT_ID(N'teammy.trg_group_mentors_legacy_projection')) > 0 RETURN;
                    IF NOT (UPDATE(mentor_id) OR UPDATE(mentor_ids)) RETURN;
                    DECLARE @changed TABLE (group_id uniqueidentifier PRIMARY KEY, mentor_id uniqueidentifier, mentor_ids nvarchar(max));
                    INSERT INTO @changed
                    SELECT i.group_id, i.mentor_id, i.mentor_ids
                    FROM inserted AS i LEFT JOIN deleted AS d ON d.group_id = i.group_id
                    WHERE ISNULL(CONVERT(nvarchar(36), i.mentor_id), N'') <> ISNULL(CONVERT(nvarchar(36), d.mentor_id), N'')
                       OR ISNULL(i.mentor_ids, N'[]') <> ISNULL(d.mentor_ids, N'[]');

                    DELETE gm FROM teammy.group_mentors AS gm JOIN @changed AS c ON c.group_id = gm.group_id;
                    WITH rows AS (
                        SELECT group_id, mentor_id AS user_id, -1 AS priority FROM @changed WHERE mentor_id IS NOT NULL
                        UNION ALL
                        SELECT c.group_id, TRY_CONVERT(uniqueidentifier, j.value), TRY_CONVERT(int, j.[key])
                        FROM @changed AS c
                        CROSS APPLY OPENJSON(CASE WHEN ISJSON(c.mentor_ids) = 1 THEN c.mentor_ids ELSE N'[]' END) AS j
                    ), distinct_rows AS (
                        SELECT r.group_id, r.user_id, MIN(r.priority) AS priority
                        FROM rows AS r JOIN teammy.users AS u ON u.user_id = r.user_id
                        GROUP BY r.group_id, r.user_id
                    )
                    INSERT INTO teammy.group_mentors (group_id, user_id, is_primary)
                    SELECT group_id, user_id, CASE WHEN ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY priority, user_id) = 1 THEN 1 ELSE 0 END
                    FROM distinct_rows;
                END;
                """);
        }

        private static void CreateTrigger(MigrationBuilder migration, string sql)
            => migration.Sql("EXEC(N'" + sql.Replace("'", "''") + "');");
    }
}
