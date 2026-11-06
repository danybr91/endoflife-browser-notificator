# Seguimiento de fin de soporte

Extensión para Firefox y Chrome que consulta la API v1 de [endoflife.date](https://endoflife.date/). Permite añadir productos y seguir un ciclo concreto o el más reciente, consultar el fin de soporte y ver ciclos posteriores con soporte y la última versión publicada de cada ciclo.

La actualización se ejecuta al iniciar el navegador y mediante una alarma configurable (24 horas por defecto), además de manualmente. La insignia muestra el total de productos sin soporte o próximos a caducar: roja si hay alguno sin soporte y amarilla si solo hay avisos. Las notificaciones del navegador se muestran al entrar en el plazo o al finalizar el soporte; dependen de que el navegador esté en ejecución. La fecha desconocida no implica que el producto tenga soporte indefinido. Las versiones sugeridas son información del catálogo, no una garantía de compatibilidad ni una actualización automática del software.

Los productos, ajustes y últimos datos consultados se guardan en el dispositivo. La copia JSON contiene la lista y los ajustes; al importarla se sustituyen los existentes. Se envían a endoflife.date las consultas necesarias para buscar y actualizar los productos.

## Compilación e instalación

Requisitos: Node.js y npm. Instala las dependencias de compilación con `npm ci`.

```sh
npm run build
```

El build limpia las salidas anteriores, comprueba los tipos y genera Firefox en `dist/firefox` y Chrome en `dist/chrome`.

Para borrar las salidas generadas sin compilar:

```sh
npm run clean
```

Para compilar ambas versiones y crear sus archivos ZIP:

```sh
npm run package
```

Los paquetes aparecen en `dist/packages` como `eol-notificator-firefox-v<versión>.zip` y `eol-notificator-chrome-v<versión>.zip`.

## Versionado

Consulta la versión actual o actualiza `manifest.json` y la versión de **Acerca de** a la vez:

```sh
npm run set-version
npm run set-version -- 1.0.1
```

En Firefox, abre `about:debugging#/runtime/this-firefox`, selecciona **Cargar complemento temporal** y abre `dist/firefox/manifest.json`. En Chrome, abre `chrome://extensions`, activa **Modo de desarrollador** y selecciona **Cargar extensión sin empaquetar** con la carpeta `dist/chrome`.

El icono procede de [endoflife.date](https://github.com/endoflife-date/endoflife.date); su logotipo adapta una obra de David Abián y Serhio Magpie. Licencia: `src/assets/icons/ENDOFLIFE-LICENSE`.
