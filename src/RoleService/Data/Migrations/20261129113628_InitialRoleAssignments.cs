using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RoleService.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialRoleAssignments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "user_role_assignments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ObjectId = table.Column<string>(type: "TEXT", maxLength: 64, nullable: false),
                    Role = table.Column<string>(type: "TEXT", maxLength: 64, nullable: false),
                    DisplayName = table.Column<string>(type: "TEXT", maxLength: 200, nullable: true),
                    Email = table.Column<string>(type: "TEXT", maxLength: 320, nullable: true),
                    AssignedByObjectId = table.Column<string>(type: "TEXT", maxLength: 64, nullable: false),
                    AssignedAtUtc = table.Column<DateTimeOffset>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_role_assignments", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_user_role_assignments_Email",
                table: "user_role_assignments",
                column: "Email");

            migrationBuilder.CreateIndex(
                name: "IX_user_role_assignments_ObjectId",
                table: "user_role_assignments",
                column: "ObjectId");

            migrationBuilder.CreateIndex(
                name: "IX_user_role_assignments_ObjectId_Role",
                table: "user_role_assignments",
                columns: new[] { "ObjectId", "Role" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_role_assignments_Role",
                table: "user_role_assignments",
                column: "Role");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "user_role_assignments");
        }
    }
}
