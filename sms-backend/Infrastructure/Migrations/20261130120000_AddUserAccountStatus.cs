using CrudOperation.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrudOperation.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261130120000_AddUserAccountStatus")]
public sealed class AddUserAccountStatus : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            SET @sms_user_active_column_exists = (
                SELECT COUNT(*)
                FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND table_name = 'Users'
                  AND column_name = 'IsActive'
            );
            SET @sms_add_user_active_column = IF(
                @sms_user_active_column_exists = 0,
                'ALTER TABLE `Users` ADD `IsActive` tinyint(1) NOT NULL DEFAULT TRUE',
                'SELECT 1'
            );
            PREPARE sms_user_active_migration FROM @sms_add_user_active_column;
            EXECUTE sms_user_active_migration;
            DEALLOCATE PREPARE sms_user_active_migration;
            """,
            suppressTransaction: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "IsActive", table: "Users");
    }
}
