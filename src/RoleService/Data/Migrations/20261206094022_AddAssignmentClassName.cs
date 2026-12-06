using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace RoleService.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddAssignmentClassName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ClassName",
                table: "user_role_assignments",
                type: "TEXT",
                maxLength: 64,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ClassName",
                table: "user_role_assignments");
        }
    }
}
