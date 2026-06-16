# Te Defiendo Laboral - Sistema de Denuncia Laboral

Sitio web estático listo para publicar en GitHub Pages.

## Funciones incluidas

- Formulario de denuncia laboral.
- Registro interno con localStorage del navegador.
- Generación automática de número de ticket.
- Seguimiento del cliente por ticket y teléfono.
- Límite de 10 mensajes adicionales por ticket.
- Panel de administrador con clave demo `admin123`.
- Estados del caso: Nuevo, En seguimiento, Contestado, Ganado, Perdido y Cerrado.
- Botón para abrir WhatsApp Web con mensaje automático al cliente.
- Reportes de clientes atendidos, casos ganados, tasa de éxito y mensajes.
- Descarga de reporte en PDF y CSV.

## Publicar en GitHub Pages

1. Crear un repositorio nuevo en GitHub, por ejemplo: `tedefiendolaboral-denuncias`.
2. Subir estos archivos a la raíz del repositorio:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `README.md`
3. Ir a **Settings > Pages**.
4. En **Build and deployment**, seleccionar:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
5. Guardar y esperar que GitHub entregue la URL pública.

## Importante para producción real

Esta versión usa localStorage, por lo tanto los datos quedan guardados en el navegador/dispositivo donde se usa el sistema. Para un sistema real con varios administradores y clientes desde distintos computadores, se debe conectar una base de datos real como Supabase, Firebase o MySQL, además de login seguro y políticas de protección de datos.
