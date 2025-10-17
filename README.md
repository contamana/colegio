# Proyectos Educativos con Telegram Bot

Una aplicación web offline (SPA) para gestionar proyectos educativos con integración de bot de Telegram. Utiliza SQL.js para almacenamiento local sin necesidad de servidor backend.

## 🚀 Características

- **100% Offline**: No requiere servidor backend ni conexión a internet después de la carga inicial
- **Base de datos local**: Utiliza SQL.js (SQLite compilado a WebAssembly)
- **Dos vistas principales**:
  - **Panel de Administración**: Para gestionar proyectos educativos y configuración
  - **Panel de Cliente**: Para visualizar y consultar proyectos disponibles
- **Diseño responsive**: Adaptado para móviles, tablets y escritorio

## 📋 Requisitos Previos

- Un navegador web moderno (Chrome 57+, Firefox 52+, Safari 11+, Edge 79+)
- Ninguna dependencia de servidor o base de datos externa

## 🔧 Instalación y Uso Local

### Opción 1: Abrir directamente desde el sistema de archivos

1. Clona o descarga este repositorio:
   ```bash
   git clone <repository-url>
   cd <repository-folder>
   ```

2. Abre el archivo `index.html` directamente en tu navegador:
   - **Windows**: Doble clic en `index.html` o arrastra el archivo al navegador
   - **macOS**: Doble clic en `index.html` o usa `open index.html`
   - **Linux**: Doble clic en `index.html` o usa `xdg-open index.html`

### Opción 2: Usar un servidor HTTP local (Recomendado)

Para evitar problemas con CORS y módulos ES6, es recomendable usar un servidor HTTP local:

#### Con Python 3:
```bash
python3 -m http.server 8000
```

#### Con Python 2:
```bash
python -m SimpleHTTPServer 8000
```

#### Con Node.js (http-server):
```bash
npx http-server -p 8000
```

#### Con PHP:
```bash
php -S localhost:8000
```

Luego abre tu navegador y visita: `http://localhost:8000`

## 📁 Estructura del Proyecto

```
.
├── index.html                  # Punto de entrada de la aplicación
├── assets/
│   ├── lib/
│   │   ├── sql-wasm.js        # Biblioteca SQL.js
│   │   └── sql-wasm.wasm      # WebAssembly de SQLite
│   ├── scripts/
│   │   └── main.js            # JavaScript principal de la aplicación
│   └── styles/
│       └── main.css           # Estilos CSS con variables y utilidades
├── README.md                   # Este archivo
└── LICENSE                     # Licencia del proyecto
```

## 💡 Uso

### Navegación entre vistas

- **Panel de Administración**: Haz clic en el botón "Admin" en la barra de navegación
- **Panel de Cliente**: Haz clic en el botón "Cliente" en la barra de navegación

### Acceso a la base de datos desde la consola

La aplicación expone utilidades globales para interactuar con la base de datos desde la consola del navegador:

```javascript
// Obtener instancia de la base de datos
const db = window.appDB.getDatabase();

// Ejecutar una consulta SQL
const result = db.exec("SELECT * FROM config");
console.log(result);

// Exportar la base de datos (devuelve Uint8Array)
const data = window.appDB.exportDatabase();

// Importar una base de datos previamente exportada
window.appDB.importDatabase(data);

// Ver el estado de la aplicación
console.log(window.appState);
```

### Persistencia de datos

Por defecto, los datos solo existen en memoria durante la sesión del navegador. Para implementar persistencia:

1. **localStorage/IndexedDB**: Los datos exportados pueden guardarse localmente
2. **Descarga de archivos**: Permite al usuario descargar la base de datos como archivo `.db`
3. **Carga de archivos**: Permite al usuario cargar una base de datos previamente guardada

## 🎨 Personalización

### Variables CSS

El archivo `assets/styles/main.css` incluye variables CSS en `:root` para facilitar la personalización:

- **Colores**: `--primary-color`, `--secondary-color`, `--accent-color`
- **Espaciado**: `--spacing-xs` a `--spacing-2xl`
- **Tipografía**: `--font-sans`, `--font-mono`
- **Sombras**: `--shadow-sm`, `--shadow-md`, `--shadow-lg`
- **Transiciones**: `--transition-fast`, `--transition-base`, `--transition-slow`

### Clases de utilidad

El CSS incluye utilidades para:
- **Flex**: `.flex`, `.flex-col`, `.items-center`, `.justify-between`, etc.
- **Grid**: `.grid`, `.grid-cols-2`, `.grid-cols-3`, etc.
- **Espaciado**: `.mt-md`, `.mb-lg`, `.p-xl`, etc.
- **Texto**: `.text-center`, `.text-primary`, `.font-bold`, etc.
- **Componentes**: `.card`, `.btn`, `.btn-primary`, etc.

## 🔒 Seguridad

- Todos los recursos (SQL.js, WASM) están incluidos localmente en el repositorio
- No se realizan llamadas a CDNs externos en tiempo de ejecución
- Los datos permanecen en el navegador del usuario

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:

1. Haz fork del proyecto
2. Crea una rama para tu característica (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la licencia especificada en el archivo LICENSE.

## 📞 Soporte

Si encuentras problemas o tienes preguntas:
1. Revisa la consola del navegador para mensajes de error
2. Verifica que estás usando un navegador compatible
3. Asegúrate de que los archivos WASM se cargan correctamente (usa un servidor HTTP local)

---

**Nota**: Esta es la versión inicial del scaffold. Las funcionalidades específicas de gestión de proyectos educativos y la integración con Telegram bot se implementarán en iteraciones futuras.
