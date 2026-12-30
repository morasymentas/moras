# Moras & Mentas

Sitio de la chacra de eventos Moras & Mentas (San José de Mayo, Uruguay).

- `chacra.html`: página de la chacra para clientes (espacios, horarios, qué incluye, fotos, consulta de fecha en vivo y preguntas frecuentes). Todo lleva a WhatsApp.
- `index.html`: página de Servicio Premium para clientes.
- `panel.html`: panel del administrador (consultas, visitas, agenda de proveedores, usuarios).
- `agenda.html`: agenda de cada proveedor y agenda de reservas de la chacra (esta solo para el administrador).
- `gastos/`: cobros, gastos y entregas de cada evento de la chacra, mes por mes (solo el administrador; guarda en la colección `gastos`).
- `invitaciones/`: invitaciones digitales de los eventos (una carpeta por evento, ej. `invitaciones/noelia-y-damian/`).
- `privacidad.html`: política de privacidad (la pide Meta para la app de WhatsApp).
- `mm-whatsapp.js`, `mm-whatsapp.css`: sección WhatsApp del panel (chats del bot).
- `bot/`: bot de WhatsApp con la API oficial de Meta y Claude. Cómo ponerlo en marcha: [bot/README.md](bot/README.md).
- `mm-datos.js`, `mm-sesion.js`, `mm.css`: conexión a la base de datos, inicio de sesión y estilos compartidos.
- `img/`: fotos del sitio.
