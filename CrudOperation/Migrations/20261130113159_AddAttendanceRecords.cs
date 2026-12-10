using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CrudOperation.Migrations;

public partial class AddAttendanceRecords : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AttendanceRecords",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                StudentId = table.Column<int>(type: "int", nullable: false),
                ClassId = table.Column<int>(type: "int", nullable: false),
                AttendanceDate = table.Column<DateOnly>(type: "date", nullable: false),
                IsPresent = table.Column<bool>(type: "tinyint(1)", nullable: false),
                RecordedByUserId = table.Column<int>(type: "int", nullable: false),
                RecordedAtUtc = table.Column<DateTime>(type: "datetime(6)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AttendanceRecords", x => x.Id);
                table.ForeignKey(
                    name: "FK_AttendanceRecords_Classes_ClassId",
                    column: x => x.ClassId,
                    principalTable: "Classes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_AttendanceRecords_Students_StudentId",
                    column: x => x.StudentId,
                    principalTable: "Students",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            })
            .Annotation("MySql:CharSet", "utf8mb4");

        migrationBuilder.CreateIndex(
            name: "IX_AttendanceRecords_ClassId_AttendanceDate",
            table: "AttendanceRecords",
            columns: new[] { "ClassId", "AttendanceDate" });

        migrationBuilder.CreateIndex(
            name: "IX_AttendanceRecords_StudentId_ClassId_AttendanceDate",
            table: "AttendanceRecords",
            columns: new[] { "StudentId", "ClassId", "AttendanceDate" },
            unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "AttendanceRecords");
    }
}
