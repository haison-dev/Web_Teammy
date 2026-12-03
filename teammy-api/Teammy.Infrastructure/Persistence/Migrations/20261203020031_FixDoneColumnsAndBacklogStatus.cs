using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// Sửa dữ liệu: bảng có cột tên "Done"/"Hoàn thành" nhưng chưa có cột nào đánh dấu hoàn thành thì đánh dấu cột đó,
    /// rồi chuyển hạng mục backlog của các công việc đang nằm ở cột hoàn thành sang "completed".
    /// </summary>
    public partial class FixDoneColumnsAndBacklogStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE c SET c.is_done = 1, c.updated_at = SYSUTCDATETIME()
                FROM teammy.columns c
                WHERE c.is_done = 0
                  AND LOWER(LTRIM(RTRIM(c.column_name))) IN (N'done', N'completed', N'complete', N'hoàn thành', N'đã xong', N'xong', N'đã hoàn thành')
                  AND NOT EXISTS (SELECT 1 FROM teammy.columns x WHERE x.board_id = c.board_id AND x.is_done = 1);
                """);

            migrationBuilder.Sql("""
                UPDATE b SET b.status = 'completed', b.updated_at = SYSUTCDATETIME()
                FROM teammy.backlog_items b
                JOIN teammy.tasks t ON t.backlog_item_id = b.backlog_item_id
                JOIN teammy.columns c ON c.column_id = t.column_id
                WHERE c.is_done = 1 AND b.status NOT IN ('completed', 'archived');
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Chỉ sửa dữ liệu, không có gì để hoàn tác.
        }
    }
}
