using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EnforceStudentCodeOwnership : Migration
    {
        // Cùng tập khoảng trắng Unicode với string.Trim() của .NET.
        private const string Whitespace = "NCHAR(9)+NCHAR(10)+NCHAR(11)+NCHAR(12)+NCHAR(13)+NCHAR(32)+NCHAR(133)+NCHAR(160)+NCHAR(5760)"
            + "+NCHAR(8192)+NCHAR(8193)+NCHAR(8194)+NCHAR(8195)+NCHAR(8196)+NCHAR(8197)+NCHAR(8198)+NCHAR(8199)"
            + "+NCHAR(8200)+NCHAR(8201)+NCHAR(8202)+NCHAR(8232)+NCHAR(8233)+NCHAR(8239)+NCHAR(8287)+NCHAR(12288)";
        private const string Trimmed = "TRIM(" + Whitespace + " FROM [student_code] COLLATE Latin1_General_100_BIN2)";

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql($"""
                IF EXISTS (
                    SELECT 1 FROM teammy.users WITH (TABLOCKX, HOLDLOCK)
                    WHERE DATALENGTH({Trimmed}) > 0
                    GROUP BY {Trimmed} COLLATE Latin1_General_100_CI_AS_KS_WS_SC
                    HAVING COUNT_BIG(*) > 1
                )
                    THROW 52004, 'DB-04: Resolve duplicate student codes before migration.', 1;

                UPDATE teammy.users
                    SET student_code = CASE WHEN DATALENGTH({Trimmed}) > 0 THEN {Trimmed} END
                    WHERE DATALENGTH(student_code) = 0 OR DATALENGTH(student_code) <> DATALENGTH({Trimmed});
                """);

            migrationBuilder.AlterColumn<string>(
                name: "student_code",
                schema: "teammy",
                table: "users",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true,
                collation: "Latin1_General_100_CI_AS_KS_WS_SC",
                oldClrType: typeof(string),
                oldType: "nvarchar(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ux_users_student_code",
                schema: "teammy",
                table: "users",
                column: "student_code",
                unique: true,
                filter: "[student_code] IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_users_student_code_canonical",
                schema: "teammy",
                table: "users",
                sql: "[student_code] IS NULL OR (DATALENGTH([student_code]) > 0 AND DATALENGTH([student_code]) = DATALENGTH(" + Trimmed + "))");

            migrationBuilder.Sql("""
                CREATE TRIGGER teammy.trg_users_keep_student_code ON teammy.users
                AFTER UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    IF UPDATE(student_code) AND EXISTS (
                        SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.user_id = d.user_id
                        WHERE d.student_code IS NOT NULL AND (
                            i.student_code IS NULL OR
                            UPPER(i.student_code) COLLATE Latin1_General_100_BIN2 <>
                            UPPER(d.student_code) COLLATE Latin1_General_100_BIN2
                        )
                    )
                        THROW 51024, N'Mã sinh viên đã gán chỉ được thay đổi cách viết hoa/thường.', 1;
                END;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP TRIGGER teammy.trg_users_keep_student_code;");

            migrationBuilder.DropIndex(
                name: "ux_users_student_code",
                schema: "teammy",
                table: "users");

            migrationBuilder.DropCheckConstraint(
                name: "ck_users_student_code_canonical",
                schema: "teammy",
                table: "users");

            migrationBuilder.AlterColumn<string>(
                name: "student_code",
                schema: "teammy",
                table: "users",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(30)",
                oldMaxLength: 30,
                oldNullable: true,
                oldCollation: "Latin1_General_100_CI_AS_KS_WS_SC");
        }
    }
}
