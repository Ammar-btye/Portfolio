document.querySelectorAll('.gallery').forEach(gallery => {
  const photos = gallery.querySelectorAll('img')
  const counter = gallery.querySelector('.slide-controls span')
  const [previous, next] = gallery.querySelectorAll('.slide-controls button')
  let index = 0

  function step(direction) {
    photos[index].hidden = true
    index = (index + direction + photos.length) % photos.length
    photos[index].hidden = false
    counter.textContent = `${index + 1} / ${photos.length}`
  }

  previous.onclick = () => step(-1)
  next.onclick = () => step(1)
  gallery.onkeydown = event => {
    if (event.key === 'ArrowLeft') step(-1)
    if (event.key === 'ArrowRight') step(1)
  }

  const slides = gallery.querySelector('.slides')
  let start
  slides.onpointerdown = event => {
    if (event.isPrimary) start = event.clientX
  }
  slides.onpointercancel = () => { start = undefined }
  slides.onpointerup = event => {
    if (!event.isPrimary || start === undefined) return
    const distance = event.clientX - start
    start = undefined
    if (Math.abs(distance) > 40) step(distance < 0 ? 1 : -1)
  }
})
