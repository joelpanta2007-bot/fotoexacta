const inputImagen = document.getElementById('inputImagen');
const nombreArchivo = document.getElementById('nombreArchivo');
const panelControles = document.getElementById('panelControles');
const vistaPrevia = document.getElementById('vistaPrevia');
const imagenPreview = document.getElementById('imagenPreview');
const pesoOriginal = document.getElementById('pesoOriginal');
const panelResultado = document.getElementById('panelResultado');
const imagenResultado = document.getElementById('imagenResultado');
const infoResultado = document.getElementById('infoResultado');
const btnProcesar = document.getElementById('btnProcesar');
const btnDescargar = document.getElementById('btnDescargar');

let archivoActual = null;
let imagenOriginal = null;
let urlResultado = null;
let blobResultado = null;

inputImagen.addEventListener('change', async (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;

  archivoActual = archivo;
  nombreArchivo.textContent = archivo.name;

  // Liberar memoria anterior
  if (urlResultado) URL.revokeObjectURL(urlResultado);
  panelResultado.classList.add('oculto');

  const url = URL.createObjectURL(archivo);
  imagenPreview.src = url;

  vistaPrevia.classList.remove('oculto');
  panelControles.classList.remove('oculto');

  const kb = (archivo.size / 1024).toFixed(1);
  pesoOriginal.textContent = `Peso original: ${kb} KB`;

  // Cargar imagen en objeto Image para canvas
  imagenOriginal = await cargarImagen(url);
});

// Botones rápidos
document.querySelectorAll('.btn-rapido').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.kb) {
      document.getElementById('pesoMaximo').value = btn.dataset.kb;
    }
    if (btn.dataset.dim) {
      const [w, h] = btn.dataset.dim.split('x');
      document.getElementById('ancho').value = w;
      document.getElementById('alto').value = h;
      document.getElementById('modoAjuste').value = 'cover';
    }
  });
});

function cargarImagen(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function formatearPeso(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// Dibuja la imagen en un canvas con las dimensiones/modo indicados
function dibujarEnCanvas(img, anchoDestino, altoDestino, modo, formato) {
  const canvas = document.createElement('canvas');
  canvas.width = anchoDestino;
  canvas.height = altoDestino;
  const ctx = canvas.getContext('2d');

  // Fondo blanco para JPG (evita fondo negro en PNG transparentes)
  if (formato === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, anchoDestino, altoDestino);
  }

  const ratioOrig = img.width / img.height;
  const ratioDest = anchoDestino / altoDestino;

  if (modo === 'cover') {
    // Recortar al centro para llenar exactamente el destino
    let sx, sy, sw, sh;
    if (ratioOrig > ratioDest) {
      sh = img.height;
      sw = img.height * ratioDest;
      sx = (img.width - sw) / 2;
      sy = 0;
    } else {
      sw = img.width;
      sh = img.width / ratioDest;
      sx = 0;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, anchoDestino, altoDestino);
  } else {
    // contain: dibujar manteniendo proporción dentro del lienzo
    ctx.drawImage(img, 0, 0, anchoDestino, altoDestino);
  }

  return canvas;
}

function canvasABlob(canvas, formato, calidad) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), formato, calidad);
  });
}

// Calcula las dimensiones iniciales según inputs
function calcularDimensionesIniciales(img) {
  const wInput = parseInt(document.getElementById('ancho').value, 10);
  const hInput = parseInt(document.getElementById('alto').value, 10);
  const modo = document.getElementById('modoAjuste').value;

  if (wInput && hInput) {
    return { w: wInput, h: hInput };
  }
  if (wInput && !hInput) {
    return { w: wInput, h: Math.round((img.height / img.width) * wInput) };
  }
  if (!wInput && hInput) {
    return { w: Math.round((img.width / img.height) * hInput), h: hInput };
  }
  return { w: img.width, h: img.height };
}

// Procesa la imagen para alcanzar el peso objetivo (si existe)
async function procesarImagen() {
  if (!imagenOriginal || !archivoActual) return;

  btnProcesar.disabled = true;
  btnProcesar.textContent = 'Procesando...';

  try {
    const formato = document.getElementById('formatoSalida').value;
    const pesoMaxKB = parseFloat(document.getElementById('pesoMaximo').value);
    const pesoMaxBytes = pesoMaxKB > 0 ? pesoMaxKB * 1024 : null;
    const modo = document.getElementById('modoAjuste').value;

    let { w, h } = calcularDimensionesIniciales(imagenOriginal);

    let blob = null;

    if (!pesoMaxBytes) {
      // Sin límite de peso: una sola conversión
      const canvas = dibujarEnCanvas(imagenOriginal, w, h, modo, formato);
      const calidad = formato === 'image/png' ? undefined : 0.9;
      blob = await canvasABlob(canvas, formato, calidad);
    } else {
      // Con límite de peso:
      // 1) Probar reduciendo calidad (para JPG/WebP)
      // 2) Si no alcanza, reducir dimensiones progresivamente
      let escala = 1;

      while (true) {
        const cw = Math.max(10, Math.round(w * escala));
        const ch = Math.max(10, Math.round(h * escala));

        if (formato === 'image/png') {
          // PNG no tiene calidad ajustable; reducimos dimensiones
          const canvas = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
          blob = await canvasABlob(canvas, formato);
        } else {
          // Búsqueda binaria de calidad entre 0.1 y 0.95
          let minQ = 0.1;
          let maxQ = 0.95;
          let mejorBlob = null;

          for (let i = 0; i < 7; i++) {
            const midQ = (minQ + maxQ) / 2;
            const canvas = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
            const testBlob = await canvasABlob(canvas, formato, midQ);

            if (testBlob.size <= pesoMaxBytes) {
              mejorBlob = testBlob;
              minQ = midQ; // intentar subir calidad
            } else {
              maxQ = midQ; // bajar calidad
            }
          }
          blob = mejorBlob;
        }

        if (blob && blob.size <= pesoMaxBytes) {
          break;
        }

        // Si aún supera el peso, reducir tamaño 20% y reintentar
        escala *= 0.8;
        if (Math.round(w * escala) < 20 || Math.round(h * escala) < 20) {
          // Límite mínimo de seguridad
          const canvas = dibujarEnCanvas(imagenOriginal, Math.round(w * escala), Math.round(h * escala), modo, formato);
          blob = await canvasABlob(canvas, formato, 0.5);
          break;
        }
      }
    }

    if (!blob) throw new Error('No se pudo procesar la imagen.');

    if (urlResultado) URL.revokeObjectURL(urlResultado);
    urlResultado = URL.createObjectURL(blob);
    blobResultado = blob;

    imagenResultado.src = urlResultado;
    panelResultado.classList.remove('oculto');

    const dimensiones = await obtenerDimensiones(blob);
    infoResultado.textContent =
      `Peso final: ${formatearPeso(blob.size)} · ${dimensiones.w} × ${dimensiones.h} px · ${formato.split('/')[1].toUpperCase()}`;
  } catch (err) {
    alert('Ocurrió un error al procesar la imagen: ' + err.message);
  } finally {
    btnProcesar.disabled = false;
    btnProcesar.textContent = 'Procesar imagen';
  }
}

function obtenerDimensiones(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.width, h: img.height });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

btnProcesar.addEventListener('click', procesarImagen);

btnDescargar.addEventListener('click', () => {
  if (!blobResultado) return;

  const formato = document.getElementById('formatoSalida').value;
  const ext = formato === 'image/jpeg' ? 'jpg' : formato === 'image/png' ? 'png' : 'webp';

  const a = document.createElement('a');
  a.href = urlResultado;
  a.download = `fotoexacta_${Date.now()}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
});