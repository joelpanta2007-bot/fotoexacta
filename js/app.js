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
const btnRestablecer = document.getElementById('btnRestablecer');
const btnTema = document.getElementById('btnTema');
const modalImagen = document.getElementById('modalImagen');
const imagenModal = document.getElementById('imagenModal');
const infoModal = document.getElementById('infoModal');
const btnCerrarModal = document.getElementById('btnCerrarModal');

let archivoActual = null;
let imagenOriginal = null;
let urlResultado = null;
let blobResultado = null;
let metaOriginal = null;
let presetPendiente = null;
let procesoId = 0;

const anioEl = document.getElementById('anio');
if (anioEl) anioEl.textContent = new Date().getFullYear();

/* ================= TEMA ================= */
function aplicarTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
  localStorage.setItem('fotoexacta_tema', tema);
  if (btnTema) {
    if (tema === 'dark') {
      btnTema.innerHTML = '<i class="fa-solid fa-sun"></i> <span id="textoTema">Modo claro</span>';
    } else {
      btnTema.innerHTML = '<i class="fa-solid fa-moon"></i> <span id="textoTema">Modo oscuro</span>';
    }
  }
}

const temaGuardado = localStorage.getItem('fotoexacta_tema') || 'dark';
aplicarTema(temaGuardado);

if (btnTema) {
  btnTema.addEventListener('click', () => {
    const actual = document.documentElement.getAttribute('data-theme');
    aplicarTema(actual === 'dark' ? 'light' : 'dark');
  });
}

/* ================= MODAL ================= */
function abrirModal(imgElement) {
  if (!imgElement || !imgElement.src) return;
  imagenModal.src = imgElement.src;

  const actualizarInfo = () => {
    infoModal.textContent = `Tamaño real: ${imagenModal.naturalWidth} × ${imagenModal.naturalHeight} px`;
  };

  if (imagenModal.complete && imagenModal.naturalWidth) {
    actualizarInfo();
  } else {
    imagenModal.onload = actualizarInfo;
  }

  modalImagen.classList.remove('oculto');
  document.body.style.overflow = 'hidden';
}

function cerrarModal() {
  modalImagen.classList.add('oculto');
  document.body.style.overflow = '';
  imagenModal.src = '';
}

if (imagenPreview) imagenPreview.addEventListener('click', () => abrirModal(imagenPreview));
if (imagenResultado) imagenResultado.addEventListener('click', () => abrirModal(imagenResultado));
if (btnCerrarModal) btnCerrarModal.addEventListener('click', cerrarModal);
if (modalImagen) {
  modalImagen.addEventListener('click', (e) => {
    if (e.target === modalImagen) cerrarModal();
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalImagen && !modalImagen.classList.contains('oculto')) {
    cerrarModal();
  }
});

/* ================= INDICADOR DE TAMAÑO DE SALIDA ================= */
function obtenerOCrearHintSalida() {
  let hint = document.getElementById('hintSalida');
  if (hint) return hint;

  const modoEl = document.getElementById('modoAjuste');
  if (!modoEl) return null;

  hint = document.createElement('p');
  hint.id = 'hintSalida';
  hint.className = 'ayuda-seccion';
  hint.style.marginTop = '0.35rem';
  hint.style.fontWeight = '600';
  hint.style.color = 'var(--primary)';

  const contenedor = modoEl.closest('.tarjeta-control') || modoEl.parentElement;
  if (contenedor) contenedor.appendChild(hint);
  return hint;
}

function parseDimension(valor) {
  const n = parseInt(valor, 10);
  if (!Number.isFinite(n) || n < 10) return null;
  return n;
}

function calcularDimensionesSalida(imgW, imgH, wInput, hInput, modo) {
  let baseW = imgW;
  let baseH = imgH;

  if (modo === 'proporcional') {
    if (wInput && hInput) {
      const escala = Math.min(wInput / imgW, hInput / imgH);
      baseW = Math.max(10, Math.round(imgW * escala));
      baseH = Math.max(10, Math.round(imgH * escala));
    } else if (wInput) {
      baseW = wInput;
      baseH = Math.max(10, Math.round((imgH / imgW) * wInput));
    } else if (hInput) {
      baseH = hInput;
      baseW = Math.max(10, Math.round((imgW / imgH) * hInput));
    }
  } else {
    if (wInput && hInput) {
      baseW = wInput;
      baseH = hInput;
    } else if (wInput) {
      baseW = wInput;
      baseH = Math.max(10, Math.round((imgH / imgW) * wInput));
    } else if (hInput) {
      baseH = hInput;
      baseW = Math.max(10, Math.round((imgW / imgH) * hInput));
    }
  }

  // Mismos topes que procesarImagen para que el indicador sea exacto
  const MAX_DIM = 4096;
  const MAX_AREA = 16000000;
  if (baseW > MAX_DIM || baseH > MAX_DIM) {
    const factor = MAX_DIM / Math.max(baseW, baseH);
    baseW = Math.max(10, Math.round(baseW * factor));
    baseH = Math.max(10, Math.round(baseH * factor));
  }
  if (baseW * baseH > MAX_AREA) {
    const factor = Math.sqrt(MAX_AREA / (baseW * baseH));
    baseW = Math.max(10, Math.round(baseW * factor));
    baseH = Math.max(10, Math.round(baseH * factor));
  }

  return { w: baseW, h: baseH };
}

function actualizarHintSalida() {
  const hint = obtenerOCrearHintSalida();
  if (!hint) return;

  if (!imagenOriginal) {
    hint.textContent = '';
    return;
  }

  const modo = document.getElementById('modoAjuste')?.value || 'proporcional';
  const wInput = parseDimension(document.getElementById('ancho')?.value);
  const hInput = parseDimension(document.getElementById('alto')?.value);

  const { w, h } = calcularDimensionesSalida(
    imagenOriginal.width,
    imagenOriginal.height,
    wInput,
    hInput,
    modo
  );

  let etiqueta = '';
  if (modo === 'proporcional') {
    etiqueta = (wInput || hInput)
      ? `Salida estimada: ${w} × ${h} px (proporcional, sin recortar)`
      : `Salida estimada: ${w} × ${h} px (original)`;
  } else {
    etiqueta = `Salida estimada: ${w} × ${h} px (medida exacta)`;
  }

  hint.textContent = etiqueta;
}

/* ================= CARGA ================= */
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  if (zonaCarga.contains(e.target)) {
    const archivo = e.dataTransfer.files[0];
    if (archivo) cargarArchivo(archivo);
  }
});

window.addEventListener('paste', (e) => {
  const items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const archivo = item.getAsFile();
      if (archivo) {
        const ext = archivo.type.split('/')[1] || 'png';
        cargarArchivo(archivo, `imagen_pegada.${ext}`);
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

  const miProceso = ++procesoId;

  archivoActual = archivo;
  nombreArchivo.textContent = nombrePersonalizado || archivo.name || 'Imagen cargada';

  if (urlResultado) URL.revokeObjectURL(urlResultado);
  panelResultado.classList.add('oculto');
  blobResultado = null;

  const url = URL.createObjectURL(archivo);
  imagenPreview.src = url;

  if (estadoVacio) estadoVacio.classList.add('oculto');
  vistaPrevia.classList.remove('oculto');
  panelControles.classList.remove('oculto');

  pesoOriginal.textContent = `Peso original: ${formatearPeso(archivo.size)} (${archivo.type || 'formato desconocido'})`;

  let imgCargada;
  try {
    imgCargada = await cargarImagen(url);
  } catch {
    alert('No se pudo leer la imagen seleccionada.');
    return;
  }

  if (miProceso !== procesoId) return;
  imagenOriginal = imgCargada;

  const tipoOrig = (archivo.type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  const formatoSoportado = ['image/jpeg', 'image/png', 'image/webp'].includes(tipoOrig)
    ? tipoOrig
    : 'image/jpeg';

  metaOriginal = {
    size: archivo.size,
    width: imagenOriginal.width,
    height: imagenOriginal.height,
    type: tipoOrig,
    formatoSoportado
  };

  autocompletarConOriginal();
  actualizarHintSalida();

  if (window.PRESET_FOTOEXACTA) {
    aplicarConfiguracion(window.PRESET_FOTOEXACTA);
    actualizarHintSalida();
    if (window.PRESET_FOTOEXACTA.autoProcesar) {
      await procesarImagen();
    }
  } else if (presetPendiente) {
    const cfg = presetPendiente;
    presetPendiente = null;
    aplicarConfiguracion(cfg);
    actualizarHintSalida();
    if (cfg.autoProcesar) {
      await procesarImagen();
    }
  }

  if (inputImagen) inputImagen.value = '';
}

function autocompletarConOriginal() {
  if (!metaOriginal) return;

  const pesoKB = metaOriginal.size / 1024;
  const pesoInput = document.getElementById('pesoMaximo');
  const unidadSelect = document.getElementById('unidadPeso');

  if (pesoInput && unidadSelect) {
    if (pesoKB >= 1024) {
      pesoInput.value = (pesoKB / 1024).toFixed(2);
      unidadSelect.value = 'MB';
    } else {
      pesoInput.value = pesoKB.toFixed(1);
      unidadSelect.value = 'KB';
    }
  }

  const anchoEl = document.getElementById('ancho');
  const altoEl = document.getElementById('alto');
  const formatoEl = document.getElementById('formatoSalida');

  if (anchoEl) anchoEl.value = metaOriginal.width;
  if (altoEl) altoEl.value = metaOriginal.height;
  if (formatoEl) formatoEl.value = metaOriginal.formatoSoportado;

  // NO se toca modoAjuste aquí para evitar cambios silenciosos de modo.
}

function aplicarConfiguracion(cfg) {
  if (cfg.peso !== undefined && cfg.peso !== null) {
    const pesoInput = document.getElementById('pesoMaximo');
    const unidadSelect = document.getElementById('unidadPeso');
    if (pesoInput) pesoInput.value = cfg.peso;
    if (unidadSelect) unidadSelect.value = cfg.unidad || 'KB';
  }
  if (cfg.dim) {
    const [w, h] = cfg.dim.split('x');
    const anchoEl = document.getElementById('ancho');
    const altoEl = document.getElementById('alto');
    if (anchoEl) anchoEl.value = w;
    if (altoEl) altoEl.value = h;
  }
  if (cfg.modo) {
    const modoEl = document.getElementById('modoAjuste');
    if (modoEl) modoEl.value = cfg.modo;
  }
  if (cfg.formato) {
    const formatoEl = document.getElementById('formatoSalida');
    if (formatoEl) formatoEl.value = cfg.formato;
  }
}

inputImagen.addEventListener('change', (e) => cargarArchivo(e.target.files[0]));

zonaCarga.addEventListener('dragover', (e) => {
  e.preventDefault();
  zonaCarga.classList.add('arrastrando');
});

zonaCarga.addEventListener('dragleave', () => zonaCarga.classList.remove('arrastrando'));

/* Actualizar indicador en vivo al editar cualquier control */
['pesoMaximo', 'unidadPeso', 'ancho', 'alto', 'modoAjuste', 'formatoSalida'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('input', actualizarHintSalida);
    el.addEventListener('change', actualizarHintSalida);
  }
});

/* Botones rápidos */
document.querySelectorAll('.btn-rapido').forEach((btn) => {
  btn.addEventListener('click', async () => {
    if (btn.dataset.peso) {
      const pesoInput = document.getElementById('pesoMaximo');
      const unidadSelect = document.getElementById('unidadPeso');
      if (pesoInput) pesoInput.value = btn.dataset.peso;
      if (unidadSelect) unidadSelect.value = btn.dataset.unidad || 'KB';
    }

    if (btn.dataset.dim) {
      const [w, h] = btn.dataset.dim.split('x');
      const anchoEl = document.getElementById('ancho');
      const altoEl = document.getElementById('alto');
      const modoEl = document.getElementById('modoAjuste');
      if (anchoEl) anchoEl.value = w;
      if (altoEl) altoEl.value = h;
      if (modoEl) modoEl.value = btn.dataset.modo || 'cover';
    }

    if (btn.dataset.formato) {
      const formatoEl = document.getElementById('formatoSalida');
      if (formatoEl) formatoEl.value = btn.dataset.formato;
    }

    actualizarHintSalida();

    if (imagenOriginal && archivoActual) {
      await procesarImagen();
    }
  });
});

/* Accesos rápidos del inicio */
document.querySelectorAll('.btn-atajo').forEach((btn) => {
  if (btn.tagName.toLowerCase() === 'a') return;
  btn.addEventListener('click', async () => {
    const cfg = { autoProcesar: true };
    if (btn.dataset.peso) {
      cfg.peso = btn.dataset.peso;
      cfg.unidad = btn.dataset.unidad || 'KB';
    }
    if (btn.dataset.dim) {
      cfg.dim = btn.dataset.dim;
      cfg.modo = btn.dataset.modo || 'cover';
    }
    if (btn.dataset.formato) cfg.formato = btn.dataset.formato;

    if (imagenOriginal && archivoActual) {
      aplicarConfiguracion(cfg);
      actualizarHintSalida();
      panelControles.scrollIntoView({ behavior: 'smooth', block: 'start' });
      await procesarImagen();
    } else {
      presetPendiente = cfg;
      inputImagen.click();
    }
  });
});

if (btnLimpiarDim) {
  btnLimpiarDim.addEventListener('click', () => {
    document.getElementById('ancho').value = '';
    document.getElementById('alto').value = '';
    actualizarHintSalida();
  });
}

/* Recuperar original: NO cambia el modo de ajuste */
if (btnRestablecer) {
  btnRestablecer.addEventListener('click', () => {
    if (!archivoActual || !metaOriginal) return;

    autocompletarConOriginal();
    actualizarHintSalida();

    blobResultado = archivoActual;
    if (urlResultado) URL.revokeObjectURL(urlResultado);
    urlResultado = URL.createObjectURL(archivoActual);

    imagenResultado.src = urlResultado;
    panelResultado.classList.remove('oculto');
    infoResultado.textContent =
      `Original restaurado: ${formatearPeso(metaOriginal.size)} · ${metaOriginal.width} × ${metaOriginal.height} px · ${(metaOriginal.type || 'image/jpeg').split('/')[1].toUpperCase()}`;
  });
}

/* ================= UTILIDADES ================= */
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

  const ratioOrig = img.width / img.height;
  const ratioDest = anchoDestino / altoDestino;

  if (modo === 'cover') {
    if (formato === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, anchoDestino, altoDestino);
    }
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
  } else if (modo === 'pad') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, anchoDestino, altoDestino);
    const escala = Math.min(anchoDestino / img.width, altoDestino / img.height);
    const dw = Math.round(img.width * escala);
    const dh = Math.round(img.height * escala);
    const dx = Math.round((anchoDestino - dw) / 2);
    const dy = Math.round((altoDestino - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    if (formato === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, anchoDestino, altoDestino);
    }
    ctx.drawImage(img, 0, 0, anchoDestino, altoDestino);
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

/* ================= PROCESAMIENTO ================= */
async function procesarImagen() {
  if (!imagenOriginal || !archivoActual) return;

  const miProceso = ++procesoId;

  btnProcesar.disabled = true;
  btnProcesar.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Procesando...';

  try {
    const formato = document.getElementById('formatoSalida').value;
    const pesoValor = parseFloat(document.getElementById('pesoMaximo').value);
    const unidadPeso = document.getElementById('unidadPeso').value;
    const pesoMaxBytes = (Number.isFinite(pesoValor) && pesoValor > 0)
      ? pesoValor * (unidadPeso === 'MB' ? 1024 * 1024 : 1024)
      : null;

    const modo = document.getElementById('modoAjuste').value;
    const wInput = parseDimension(document.getElementById('ancho').value);
    const hInput = parseDimension(document.getElementById('alto').value);

    const { w: baseW, h: baseH } = calcularDimensionesSalida(
      imagenOriginal.width,
      imagenOriginal.height,
      wInput,
      hInput,
      modo
    );

    const mismaDimension = baseW === imagenOriginal.width && baseH === imagenOriginal.height;
    const tipoOrig = (archivoActual.type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
    const mismoFormato = tipoOrig === formato;

    if (mismaDimension && mismoFormato && pesoMaxBytes && archivoActual.size <= pesoMaxBytes) {
      if (miProceso !== procesoId) return;
      blobResultado = archivoActual;
      if (urlResultado) URL.revokeObjectURL(urlResultado);
      urlResultado = URL.createObjectURL(archivoActual);
      imagenResultado.src = urlResultado;
      panelResultado.classList.remove('oculto');
      infoResultado.textContent =
        `La imagen ya pesa ${formatearPeso(archivoActual.size)} (≤ ${pesoValor} ${unidadPeso}). Se mantiene la original.`;
      return;
    }

    let resultadoBlob = null;

    if (!pesoMaxBytes) {
      const canvas = dibujarEnCanvas(imagenOriginal, baseW, baseH, modo, formato);
      const calidad = formato === 'image/png' ? undefined : 0.9;
      resultadoBlob = await canvasABlob(canvas, formato, calidad);
    } else {
      let escala = 1;
      let blob = null;
      let intentos = 0;
      const MAX_INTENTOS = 12;

      while (intentos < MAX_INTENTOS) {
        intentos++;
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

          if (!mejorBlob) {
            const canvasMin = dibujarEnCanvas(imagenOriginal, cw, ch, modo, formato);
            const testMin = await canvasABlob(canvasMin, formato, 0.05);
            if (testMin.size <= pesoMaxBytes) {
              mejorBlob = testMin;
            } else {
              // Ni con calidad mínima cabe: bajar escala proporcionalmente
              const ratio = Math.sqrt(pesoMaxBytes / testMin.size);
              escala = escala * Math.min(0.9, Math.max(0.5, ratio * 0.95));
              if (Math.round(baseW * escala) < 20 || Math.round(baseH * escala) < 20) {
                const canvasFinal = dibujarEnCanvas(
                  imagenOriginal,
                  Math.max(10, Math.round(baseW * escala)),
                  Math.max(10, Math.round(baseH * escala)),
                  modo,
                  formato
                );
                blob = await canvasABlob(canvasFinal, formato, 0.5);
                break;
              }
              continue;
            }
          }

          blob = mejorBlob;
        }

        if (blob && blob.size <= pesoMaxBytes) break;

        if (blob && blob.size > pesoMaxBytes) {
          const ratio = Math.sqrt(pesoMaxBytes / blob.size);
          escala = escala * Math.min(0.9, Math.max(0.5, ratio * 0.95));
        } else {
          escala *= 0.85;
        }

        if (Math.round(baseW * escala) < 20 || Math.round(baseH * escala) < 20) {
          const canvasFinal = dibujarEnCanvas(
            imagenOriginal,
            Math.max(10, Math.round(baseW * escala)),
            Math.max(10, Math.round(baseH * escala)),
            modo,
            formato
          );
          blob = await canvasABlob(canvasFinal, formato, 0.5);
          break;
        }
      }

      resultadoBlob = blob;
    }

    if (miProceso !== procesoId) return;
    if (!resultadoBlob) throw new Error('No se pudo procesar la imagen.');

    blobResultado = resultadoBlob;
    if (urlResultado) URL.revokeObjectURL(urlResultado);
    urlResultado = URL.createObjectURL(blobResultado);

    imagenResultado.src = urlResultado;
    panelResultado.classList.remove('oculto');

    const dimensiones = await obtenerDimensiones(blobResultado);
    if (miProceso !== procesoId) return;

    let texto = `Peso final: ${formatearPeso(blobResultado.size)} · ${dimensiones.w} × ${dimensiones.h} px · ${formato.split('/')[1].toUpperCase()}`;
    if (pesoMaxBytes && blobResultado.size > pesoMaxBytes) {
      texto += ' (mínimo alcanzado)';
    }
    infoResultado.textContent = texto;
  } catch (err) {
    if (miProceso === procesoId) {
      alert('Ocurrió un error al procesar la imagen: ' + err.message);
    }
  } finally {
    if (miProceso === procesoId) {
      btnProcesar.disabled = false;
      btnProcesar.innerHTML = (window.PRESET_FOTOEXACTA && window.PRESET_FOTOEXACTA.btnText)
        ? window.PRESET_FOTOEXACTA.btnText
        : '<i class="fa-solid fa-wand-magic-sparkles"></i> Procesar imagen';
    }
  }
}

btnProcesar.addEventListener('click', procesarImagen);

btnDescargar.addEventListener('click', () => {
  if (!blobResultado) return;

  const tipo = (blobResultado.type || document.getElementById('formatoSalida').value || 'image/jpeg').toLowerCase();
  let ext = 'jpg';
  if (tipo.includes('png')) ext = 'png';
  else if (tipo.includes('webp')) ext = 'webp';
  else if (tipo.includes('avif')) ext = 'avif';
  else if (tipo.includes('gif')) ext = 'gif';

  const a = document.createElement('a');
  a.href = urlResultado;
  a.download = `fotoexacta_${Date.now()}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
});

if (window.PRESET_FOTOEXACTA && window.PRESET_FOTOEXACTA.btnText && btnProcesar) {
  btnProcesar.innerHTML = window.PRESET_FOTOEXACTA.btnText;
}

// Inicializar indicador si ya hay valores
actualizarHintSalida();