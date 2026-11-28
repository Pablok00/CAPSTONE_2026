# Sistema de Gestión — Hotel & Centro de Eventos El Almendro

## Seguridad, confidencialidad y acceso al sistema

La información disponible en esta sección del repositorio tiene fines exclusivamente académicos y documentales, permitiendo conocer la arquitectura, estructura y organización del sistema desarrollado para el Hotel & Centro de Eventos El Almendro.

Por motivos de seguridad, confidencialidad y protección de la propiedad intelectual, en la versión actual de esta sección no se incluye el código fuente original, los datos reales, las credenciales ni las configuraciones internas de la plataforma. Esta medida tiene como finalidad resguardar la integridad del sistema, prevenir accesos no autorizados y evitar la reproducción o utilización indebida del desarrollo realizado por nuestro equipo.

En caso de requerir acceso a la aplicación completa, una demostración de sus funcionalidades o una revisión técnica del proyecto, se deberá contactar directamente a los integrantes del equipo desarrollador mediante sus respectivos correos institucionales académicos.

Las carpetas de frontend y backend se mantienen únicamente como referencia estructural y están deliberadamente vacías de código. Los archivos `.gitkeep` permiten conservar esta organización en Git.

## Presentación

Desarrollamos una aplicación web para reunir la información de mantenimiento,
las solicitudes internas, las tareas y los recursos del Hotel & Centro de Eventos El Almendro.
Integramos estas áreas en un espacio común para facilitar la consulta y el seguimiento del trabajo.

El sistema está orientado a la administración y al personal que participa en la operación del hotel.
Cada usuario accede a la información y a las acciones que corresponden a sus permisos.

## Objetivo del proyecto

Buscamos reducir la dispersión de antecedentes y facilitar la coordinación de las actividades diarias.
Centralizamos registros operativos, documentación y antecedentes históricos para que las decisiones
puedan apoyarse en información organizada y accesible.

La solución permite distinguir necesidades pendientes, trabajos en curso y registros finalizados,
sin confundir los datos históricos con las existencias o los estados operativos actuales.

## Funcionalidades del sistema

| Módulo | Utilidad para el hotel |
| --- | --- |
| Dashboard y resumen operativo | Reúne indicadores disponibles, acceso a las áreas de trabajo y un calendario de tareas para facilitar la revisión de pendientes. |
| Mantenciones generales | Permite consultar fichas de elementos, registrar trabajos y revisar sus antecedentes, manteniendo separados los registros operativos y los históricos. |
| Guía preventiva | Organiza recomendaciones y contenidos de mantenimiento preventivo para su consulta y administración por personal autorizado. |
| Solicitudes internas | Permite registrar necesidades, revisar solicitudes y dejar constancia de su aprobación o rechazo. |
| Mantenciones reactivas | Vincula las solicitudes aprobadas con la atención del trabajo, su asignación, cambios de estado, cierre y reapertura cuando corresponde. |
| Tareas y calendario | Organiza tareas con fechas límite, responsables y avances; permite consultar pendientes, vencimientos, trabajos completados y su historial. |
| Inventario y bodegas | Gestiona productos, existencias iniciales, entradas y salidas; permite consultar movimientos y distinguirlos de los inventarios históricos. |
| Trabajadores y documentación | Reúne fichas laborales y documentos asociados, con opciones de carga, consulta y descarga según los permisos disponibles. |
| Áreas operativas | Permite consultar máquinas, baños, televisores, controles, puertas y fosas, con sus registros específicos y ubicaciones. |
| Jardinería | Organiza la consulta de sectores, trabajos documentados, pautas de riego y labores complementarias, sin convertir las pautas en trabajos ejecutados. |
| Prevención | Reúne cartas de planificación y documentación de prevención, con funciones de administración para los perfiles autorizados. |
| Mejoras y remodelaciones | Facilita la consulta de proyectos, tareas, estados y avances, con representación de la planificación mediante cartas Gantt. |
| Administración y acceso | Gestiona cuentas, aprobación de accesos y delegaciones administrativas, con controles que distinguen los permisos de cada perfil. |
| Avisos e historiales | Muestra avisos sobre determinadas solicitudes y permite consultar la evolución de tareas y mantenciones, conservando sus antecedentes. |

Las acciones de cada módulo dependen del perfil del usuario y de los servicios habilitados.
Los contenidos preventivos documentan recomendaciones; no representan por sí solos trabajos realizados.

## Tecnologías y arquitectura

Organizamos la solución en una interfaz web y servicios centralizados en Supabase.
Esta separación permite mantener las pantallas y las operaciones de datos en componentes diferenciados.

| Tecnología | Función dentro de la solución |
| --- | --- |
| HTML, CSS y JavaScript | Construyen las pantallas, los formularios y la interacción de la aplicación en el navegador. |
| Tailwind CSS | Aporta estilos para organizar la presentación de los componentes de la interfaz. |
| Supabase y PostgreSQL | Proporcionan los servicios backend y el almacenamiento estructurado de la información. |
| Supabase Auth | Gestiona la autenticación de las cuentas que acceden al sistema. |
| Políticas RLS y funciones SQL | Aplican reglas de acceso a los datos y validaciones de las operaciones en el servidor. |
| Supabase Storage | Almacena documentos laborales y de prevención con controles de acceso. |
| Edge Functions | Complementan el backend con operaciones administrativas específicas de cuentas y documentos. |
| Realtime | Comunica determinados cambios entre sesiones para actualizar información relacionada con solicitudes y mantenciones reactivas. |
| Vercel | Plataforma de despliegue de la interfaz web estática; Supabase mantiene los servicios y los datos. |

La autorización de las operaciones corresponde al backend: los controles visibles de la interfaz
acompañan esas reglas, pero no las sustituyen. La actualización entre sesiones se aplica a los cambios
contemplados por el sistema y se complementa con la consulta de información actualizada.

## Organización del proyecto

- **frontend/**: estructura de referencia de la interfaz web (`css`, `js` y `tools`), sin código fuente.
- **backend/**: representación de la capa backend; su implementación no se publica en esta carpeta.
- **README.md**: presentación general de la solución y de su alcance.

La base de datos y los servicios administrados funcionan en Supabase.
La carpeta backend/ conserva únicamente los directorios de referencia de las funciones administrativas, sin sus implementaciones ni la configuración de la base de datos.

## Valor de la solución

Con esta herramienta buscamos facilitar la coordinación del personal, ordenar la documentación
y dar continuidad al seguimiento de las operaciones del hotel. Reunir solicitudes, trabajos,
responsables y antecedentes permite consultar qué necesita atención y conservar el contexto
de las decisiones, apoyando una gestión más organizada del establecimiento.
