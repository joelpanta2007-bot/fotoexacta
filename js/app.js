const inputImagen = document.getElementById('inputImagen');
const vistaPrevia = document.getElementById('vistaPrevia');
const imagenPreview = document.getElementById('imagenPreview');
const pesoOriginal = document.getElementById('pesoOriginal');

inputImagen.addEventListener('change', (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;

  imagenPreview.src = URL.createObjectURL(archivo);
  vistaPrevia.classList.remove('oculto');

  const kb = (archivo.size / 1024).toFixed(1);
  pesoOriginal.textContent = `Peso original: ${kb} KB`;
});