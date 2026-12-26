async function load(src) {
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

export async function makeStory(matches, demo) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  const [logo, ...images] = await Promise.all(['/favicon.svg', ...matches.map(p => p.image)].map(load));
  await document.fonts.ready;
  function text(label, x, y, font, color = '#233e40', width = 930) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y, width);
  }
  ctx.fillStyle = '#faf7ef';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text('Kreativcafé Kleine Auszeit', 540, 215, '500 64px Caveat', '#1c697d');
  text('Mein Keramik Match', 540, 333, '600 94px "Playfair Display"');
  ctx.beginPath();
  ctx.moveTo(585, 367);
  ctx.quadraticCurveTo(745, 342, 947, 359);
  ctx.strokeStyle = '#fdbd19';
  ctx.lineWidth = 9;
  ctx.stroke();

  const positions = {
    1: [[540, 972, 790, -.045]],
    2: [[405, 690, 500, -.08], [675, 1330, 500, .06]],
    3: [[540, 734, 540, -.045], [280, 1370, 430, -.09], [793, 1352, 440, .08]]
  };
  matches.forEach((product, index) => {
    const [x,y,size,angle] = positions[matches.length][index];
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.shadowColor = '#472e1828';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-size/2 - 18, -size/2 - 55, size + 36, size + 110);
    ctx.shadowColor = 'transparent';
    const img = images[index] ?? logo;
    if (img) {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * .63, side, side,
        -size/2, -size/2 - 37, size, size);
    }
    text(product.name, 0, size/2 + 25, '500 54px Caveat', '#1c697d', size - 12);
    ctx.restore();
  });
  text('kreativcafe-kleineauszeit.de/keramik-match', 540, 1710, '600 34px Inter', '#1c697d');
  if (demo) text('Beispielauswahl', 540, 1764, '400 28px Inter', '#556561');
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('Story export failed');
  return new File([blob], 'Keramik-Match.png', { type: blob.type });
}

export async function shareStory(file) {
  const files = [file];
  try {
    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files });
      return 'share';
    }
  } catch (error) {
    if (error.name === 'AbortError') return null;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return 'download';
}
