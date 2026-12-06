# elDataFut

Seguimiento del fútbol argentino en un solo lugar. Consultá clubes, resultados recientes, próximos partidos, noticias y estadísticas de la Liga Profesional.

🌐 **Web:** [eldatafut.vercel.app](https://eldatafut.vercel.app/)

## Qué podés encontrar

- Buscador de clubes de Primera con información de la temporada consultada.
- Dos resultados recientes y el próximo partido publicado para cada club.
- Agenda destacada y noticias de fútbol argentino.
- Detalle de partidos con marcador, estadísticas, forma reciente y alineaciones cuando las fuentes las publican.
- Pronóstico del tiempo para próximos encuentros cuando hay datos disponibles.
- Cuotas publicadas por las fuentes y comparación externa opcional.
- Estimaciones experimentales de resultados con Poisson y Monte Carlo para próximos partidos, basadas en los últimos resultados disponibles.
- Diseño adaptable, modo claro y oscuro, y controles que contemplan la preferencia por movimiento reducido.

La información depende de su disponibilidad en las fuentes externas y puede cambiar. Las probabilidades son orientativas: no son cuotas ni recomendaciones de apuesta.

## Fuentes de datos

- **ESPN:** equipos, calendarios, marcadores, estadísticas, alineaciones y noticias.
- **Olé** y **Liga Profesional:** noticias mediante sus feeds públicos.
- **Open-Meteo:** búsqueda de ubicación y pronóstico del tiempo.
- **The Odds API:** cuotas adicionales para próximos partidos, si se configura una clave válida y el evento está disponible.

Los datos se muestran cuando las fuentes los proporcionan; la aplicación no reemplaza los sitios oficiales. Cada noticia enlaza con su fuente.

## Tecnologías

- HTML, CSS y JavaScript sin framework.
- Node.js para el servidor local y los endpoints que actúan como proxy.
- Funciones de API compatibles con el despliegue en Vercel.

## Ejecutar localmente

Necesitás **Node.js 18 o superior**. El proyecto no requiere instalar dependencias npm.

```bash
git clone https://github.com/GaelCanoDev/datafut.git
cd datafut
node server.js
```

Abrí [http://127.0.0.1:3000](http://127.0.0.1:3000). Para consultar los datos en vivo, usá este servidor local; abrir `index.html` directamente o usar una extensión de servidor estático no inicia los endpoints del proyecto.

El servidor escucha en `127.0.0.1` y usa el puerto `3000` por defecto. Podés cambiarlo con la variable de entorno `PORT`.

## Despliegue en Vercel

1. Importá el repositorio en Vercel y desplegalo desde la raíz del proyecto.
2. Para habilitar la comparación externa de cuotas, agregá `THE_ODDS_API_KEY` en las variables de entorno del proyecto. La clave es opcional: sin ella, la aplicación puede mostrar las cuotas que ESPN publique, pero no consultar The Odds API.
3. Volvé a desplegar después de agregar o cambiar la variable.

La web y las funciones `/api/espn`, `/api/news` y `/api/odds` se despliegan junto con el proyecto.

## Kit de difusión

### GitHub

**Descripción corta del repositorio:**  
Seguimiento de clubes, partidos, noticias y estadísticas del fútbol argentino.

**Publicación:**  
Presento elDataFut: una web para seguir el fútbol argentino.
Consultá clubes, resultados, próximos partidos, noticias y estadísticas.
https://eldatafut.vercel.app/

### Facebook

¿Querés seguir de cerca el fútbol argentino? ⚽ Con elDataFut encontrás clubes, resultados, próximos partidos, noticias y estadísticas.
Todo en un solo lugar, con información según lo que publican las fuentes.
Entrá y conocelo: https://eldatafut.vercel.app/

### X

⚽ Presento elDataFut: seguí clubes, resultados, próximos partidos, noticias y estadísticas del fútbol argentino.
Todo en un solo lugar: https://eldatafut.vercel.app/
#FútbolArgentino #LigaProfesional

### LinkedIn

Comparto elDataFut, un proyecto web para seguir el fútbol argentino.
Buscá clubes y consultá resultados, próximos encuentros, noticias y estadísticas.
Incluye estimaciones experimentales, solo orientativas y no recomendaciones de apuesta.
Conocé el proyecto: https://eldatafut.vercel.app/

## Créditos

Creado por [GaelCanoTech](https://gaelcano.vercel.app). Los nombres, marcas y datos de terceros pertenecen a sus respectivos titulares y fuentes.
