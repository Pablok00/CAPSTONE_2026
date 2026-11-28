# Funciones y auxiliares de gestión de cuentas

Este directorio contiene la entrada de previsualización y los módulos compartidos para inspección, conservación histórica, coordinación y reautenticación. La función hermana usuario-eliminacion-ejecutar importa varios de estos módulos; deben conservarse y desplegarse respetando sus rutas relativas.

Las operaciones dependen de los contratos PostgreSQL, de la sesión y de la autorización del servidor. Consultar una operación o una identidad histórica no equivale a ejecutar una eliminación. Los controles de conservación, revisión y recuperación forman parte del flujo operativo.

La configuración de conexión, TLS, JWT y orígenes permitidos se gestiona en el entorno de servidor. No deben copiarse secretos al navegador. Este código no incluye todo el esquema, las políticas ni las RPC necesarias para reconstruir el backend. No desplegar ni probar eliminaciones sin revisar los contratos y autorizar el entorno y los datos utilizados.

Véase el [README del proyecto](../../../../README.md) para arquitectura y ejecución del frontend.
