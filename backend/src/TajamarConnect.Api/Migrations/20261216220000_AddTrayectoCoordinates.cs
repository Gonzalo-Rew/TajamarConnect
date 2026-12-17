using Microsoft.EntityFrameworkCore.Migrations;

namespace TajamarConnect.Api.Migrations;

public partial class AddTrayectoCoordinates : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        foreach (var name in new[] { "ORIGEN", "DESTINO" })
        {
            migrationBuilder.AddColumn<decimal>($"{name}_LATITUD", "TRAYECTOS", "decimal(9,6)", nullable: true);
            migrationBuilder.AddColumn<decimal>($"{name}_LONGITUD", "TRAYECTOS", "decimal(9,6)", nullable: true);
            migrationBuilder.AddCheckConstraint($"CK_TRAYECTOS_{name}_COORDENADAS", "TRAYECTOS",
                $"([{name}_LATITUD] IS NULL AND [{name}_LONGITUD] IS NULL) OR " +
                $"([{name}_LATITUD] IS NOT NULL AND [{name}_LONGITUD] IS NOT NULL AND " +
                $"[{name}_LATITUD] BETWEEN -90 AND 90 AND [{name}_LONGITUD] BETWEEN -180 AND 180)");
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        foreach (var name in new[] { "ORIGEN", "DESTINO" })
        {
            migrationBuilder.DropCheckConstraint($"CK_TRAYECTOS_{name}_COORDENADAS", "TRAYECTOS");
            migrationBuilder.DropColumn($"{name}_LATITUD", "TRAYECTOS");
            migrationBuilder.DropColumn($"{name}_LONGITUD", "TRAYECTOS");
        }
    }
}
