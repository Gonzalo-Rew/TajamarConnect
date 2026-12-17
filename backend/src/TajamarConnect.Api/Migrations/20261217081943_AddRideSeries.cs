using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TajamarConnect.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRideSeries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ID_SERIE",
                table: "TRAYECTOS",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_TRAYECTOS_ID_SERIE",
                table: "TRAYECTOS",
                column: "ID_SERIE");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TRAYECTOS_ID_SERIE",
                table: "TRAYECTOS");

            migrationBuilder.DropColumn(
                name: "ID_SERIE",
                table: "TRAYECTOS");
        }
    }
}
