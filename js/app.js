const inputImagen = document.getElementById('inputImagen');
const nombreArchivo = document.getElementById('nombreArchivo');
const zonaCarga = document.getElementById('zonaCarga');
const panelControles = document.getElementById('panelControles');
const vistaPrevia = document.getElementById('vistaPrevia');
const imagenPreview = document.getElementById('imagenPreview');
const pesoOriginal = document.getElementById('pesoOriginal');
const panelResultado = document.getElementById('panelResultado');
const imagenResultado = document.getElementById('imagenResultado');
const infoResultado = document.getElementById('infoResultado');
const estadoVacio = document.getElementById('estadoVacio');
const btnProcesar = document.getElementById('btnProcesar');
const btnDescargar = document.getElementById('btnDescargar');
const btnLimpiarDim = document.getElementById('btnLimpiarDim');

let archivoActual = null;
let imagenOriginal = null;
let urlResultado = null;
let blobResultado = null;

const anioEl = document.getElementById('anio');
if (anioEl) anioEl.textContent = new Date().getFullYear();

// Evitar que el navegador abra imágenes en otra pestaña si se sueltan fuera de la zona de carga
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  if (zonaCarga.contains(e.target)) {
    const archivo = e.dataTransfer.files[0];
    if (archivo) cargarArchivo(archivo);
  }
});

// Permitir pegar una imagen con Ctrl + V en cualquier parte de la página
window.addEventListener('paste', (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const archivo = item.getAsFile();
      if (archivo) {
        // Renombrar si viene sin nombre claro
        const nombre = archivo.name && archivo.name !== 'image.png' ? archivo.name : `imagen_pegada.${archivo.type.split('/')[1] || 'png'}`;
        cargarArchivo(archivo, nombre);
      }
      break;
    }
  }
});

async function cargarArchivo(archivo, nombrePersonalizado = null) {
  if (!archivo) return;
  if (!archivo.type.startsWith('image/')) {
    alert('Por favor selecciona un archivo de imagen válido.');
    return;
  }

  archivoActual = archivo;
  nombreArchivo.textContent = nombrePersonalizado || archivo.name || 'Imagen pegada';

  if (urlResultado) URL.revokeObjectURL(urlResultado);
  panelResultado.classList.add('oculto');
  blobResultado = null;

  const url = URL.createObjectURL(archivo);
  imagenPreview.src = url;

  if (estadoVacio) estadoVacio.classList.add('oculto');
  vistaPrevia.classList.remove('oculto');
  panelControles.classList.remove('oculto');

  const kb = archivo.size / 1024;
  pesoOriginal.textContent = `Peso original: ${formatearPeso(archivo.size)} (${archivo.type || 'formato desconocido'})`;

  imagenOriginal = await cargarImagen(url);

  // Autocompletar peso deseado con el peso actual de la imagen
  const pesoInput = document.getElementById('pesoMaximo');
  const unidadSelect = document.getElementById('unidadPeso');
  if (kb >= 1024) {
    pesoInput.value = (kb / 1024).toFixed(2);
    unidadSelect.value = 'MB';
  } else {
    pesoInput.value = kb.toFixed(1);
    unidadSelect.value = 'KB';
  }

  // Autocompletar ancho y alto con las dimensiones actuales
  document.getElementById('ancho').value = imagenOriginal.width;
  document.getElementById('alto').value = imagenOriginal.height;
}

inputImagen.addEventListener('change', (e) => cargarArchivo(e.target.files[0]));

zonaCarga.addEventListener('dragover', (e) => {
  e.preventDefault();
  zonaCarga.classList.add('arrastrando');
});

zonaCarga.addEventListener('dragleave', () => zonaCarga.classList.remove('arrastrando'));

// Botones rápidos
document.querySelectorAll('.btn-rapido').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.peso) {
      document.getElementById('pesoMaximo').value = btn.dataset.peso;
      document.getElementById('unidadPeso').value = btn.dataset.unidad || 'KB';
    }
    if (btn.dataset.dim) {
      const [w, h] = btn.dataset.dim.split('x');
      document.getElementById('ancho').value = w;
      document.getElementById('alto').value = h;
    }
  });
});

if (btnLimpiarDim) {
  btnLimpiarDim.addEventListener('click', () => {
    document.getElementById('ancho').value = '';
    document.getElementById('alto').value = '';
  });
}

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

function dibujarEnCanvas(img, anchoDestino, altoDestino, modo, formato) {
  const canvas = document.createElement('canvas');
  canvas.width = anchoDestino;
  canvas.height = altoDestino;
  const ctx = canvas.getContext('2d');

  if (formato === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, anchoDestino, altoDestino);
  }

  const ratioOrig = img.width / img.height;
  const ratioDest = anchoDestino / altoDestino;

  if (modo === 'cover') {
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
    const escala = Math.min(anchoDestino / img.width, altoDestino / img.height);
    const dw = Math.round(img.width * escala);
    const dh = Math.round(img.height * escala);
    const dx = Math.round((anchoDestino - dw) / 2);
    const dy = Math.round((altoDestino - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  return canvas;
}

function canvasABlob(canvas, formato, calidad) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), formato, calidad);
  });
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

async function procesarImagen() {
  if (!imagenOriginal || !archivoActual) return;

  btnProcesar.disabled = true;
  btnProcesar.textContent = 'Procesando...';

  try {
    const formato = document.getElementById('formatoSalida').value;
    const pesoValor = parseFloat(document.getElementById('pesoMaximo').value);
    const unidadPeso = document.getElementById('unidadPeso').value;
    const pesoMaxBytes = pesoValor > 0
      ? pesoValor * (unidadPeso === 'MB' ? 1024 * 1024 : 1024)
      : null;

    const modo = document.getElementById('modoAjuste').value;
    const wInput = parseInt(document.getElementById('ancho').value, 10);
    const hInput = parseInt(document.getElementById('alto').value, 10);

    let baseW = imagenOriginal.width;
    let baseH = imagenOriginal.height;

    if (wInput && hInput) {
      baseW = wInput;
      baseH = hInput;
    } else if (wInput && !hInput) {
      baseW = wInput;
      baseH = Math.round((imagenOriginal.height / imagenOriginal.width) * wInput);
    } else if (!wInput && hInput) {
      baseH = hInput;
      baseW = Math.round((imagenOriginal.width / imagenOriginal.height) * hInput);
    }

    const mismaDimension = baseW === imagenOriginal.width && baseH === imagenOriginal.height;
    const tipoOrig = (archivoActual.type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
    const mismoFormato = tipoOrig === formato;

    if (mismaDimension && mismoFormato && pesoMaxBytes && archivoActual.size <= pesoMaxBytes) {
      blobResultado = archivoActual;
      if (urlResultado) URL.revokeObjectURL(urlResultado);
      urlResultado = URL.createObjectURL(archivoActual);
      imagenResultado.src = urlResultado;
      panelResultado.classList.remove('oculto');
      infoResultado.textContent =
        `La imagen ya pesa ${formatearPeso(archivoActual.size)} (≤ ${pesoValor} ${unidadPeso}). Se mantiene la original.`;
      return;
    }

    if (!pesoMaxBytes) {
      const canvas = dibujarEnCanvas(imagenOriginal, baseW, baseH, modo, formato);
      const calidad = formato === 'image/png' ? undefined : 0.9;
      blobResultado = await canvasABlob(canvas, formato, calidad);
    } else {
      let escala = 1;
      let blob = null;

      while (true) {
        const cw = Math.max(10, Math.round(baseW * escala));
        const ch = Math.max(10, Math.round(baseH * escala));

        if (formato === 'image/png') {
          const canvas = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
          blob = await canvasABlob(canvas, formato);
        } else {
          let minQ = 0.05;
          let maxQ = 0.95;
          let mejorBlob = null;

          for (let i = 0; i < 8; i++) {
            const midQ = (minQ + maxQ) / 2;
            const canvas = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
            const testBlob = await canvasABlob(canvas, formato, midQ);

            if (testBlob.size <= pesoMaxBytes) {
              mejorBlob = testBlob;
              minQ = midQ;
            } else {
              maxQ = midQ;
            }
          }

          const canvasMin = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
          const testMin = await canvasABlob(canvasMin, formato, 0.05);
          if (!mejorBlob && testMin.size <= pesoMaxBytes) {
            mejorBlob = testMin;
          }

          blob = mejorBlob;

          if (!blob) {
            const ratio = Math.sqrt(pesoMaxBytes / testMin.size);
            escala = escala * Math.min(0.9, Math.max(0.5, ratio * 0.95));
            if (Math.round(baseW * escala) < 20 || Math.round(baseH * escala) < 20) {
              const canvasFinal = dibujarEnCanvas(imagenOriginal, Math.round(baseW * escala), Math.round(baseH * escala), modo, formato);
              blob = await canvasABlob(canvasFinal, formato, 0.5);
              break;
            }
            continue;
          }
        }

        if (blob && blob.size <= pesoMaxBytes) break;

        if (blob && blob.size > pesoMaxBytes) {
          const ratio = Math.sqrt(pesoMaxBytes / blob.size);
          escala = escala * Math.min(0.9, Math.max(0.5, ratio * 0.95));
        } else {
          escala *= 0.85;
        }

        if (Math.round(baseW * escala) < 20 || Math.round(baseH * escala) < 20) {
          const canvasFinal = dibujarEnCanvas(imagenOriginal, Math.max(10, Math.round(baseW * escala)), Math.max(10, Math.round(baseH * escala)), modo, formato);
          blob = await canvasABlob(canvasFinal, formato, 0.5);
          break;
        }
      }

      blobResultado = blob;
    }

    if (!blobResultado) throw new Error('No se pudo procesar la imagen.');

    if (urlResultado) URL.revokeObjectURL(urlResultado);
    urlResultado = URL.createObjectURL(blobResultado);

    imagenResultado.src = urlResultado;
    panelResultado.classList.remove('oculto');

    const dimensiones = await obtenerDimensiones(blobResultado);
    infoResultado.textContent =
      `Peso final: ${formatearPeso(blobResultado.size)} · ${dimensiones.w} × ${dimensiones.h} px · ${formato.split('/')[1].toUpperCase()}`;
  } catch (err) {
    alert('Ocurrió un error al procesar la imagen: ' + err.message);
  } finally {
    btnProcesar.disabled = false;
    btnProcesar.textContent = 'Procesar imagen';
  }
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