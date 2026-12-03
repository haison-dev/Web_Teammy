using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Teammy.Infrastructure.Persistence.Migrations
{
    public partial class RenameTeammyAccountEmails : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DECLARE @oldSuffix nvarchar(32) = N'@teammy.local';
                DECLARE @newSuffix nvarchar(32) = N'@teammy';

                IF EXISTS (
                    SELECT 1
                    FROM teammy.users AS old_account
                    JOIN teammy.users AS existing_account
                        ON existing_account.email = STUFF(old_account.email, LEN(old_account.email) - LEN(@oldSuffix) + 1, LEN(@oldSuffix), @newSuffix)
                    WHERE LOWER(RIGHT(old_account.email, LEN(@oldSuffix))) = @oldSuffix
                )
                    THROW 51022, N'Trùng địa chỉ @teammy. Vui lòng xử lý tài khoản trùng trước khi cập nhật.', 1;

                UPDATE teammy.users
                SET email = STUFF(email, LEN(email) - LEN(@oldSuffix) + 1, LEN(@oldSuffix), @newSuffix)
                WHERE LOWER(RIGHT(email, LEN(@oldSuffix))) = @oldSuffix;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Giữ địa chỉ mới vì tài khoản có thể đã được tạo hoặc cập nhật sau khi đổi miền.
        }
    }
}
