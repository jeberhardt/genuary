// The grain every sketch shares: fine speckle, like ink that didn't quite take to the paper.
// It is drawn with p5's random(), so call Piece.chance('grain') first to make it repeatable.
window.Grain = {
  // Returns a square tile of specks in one colour, to use as a repeating pattern.
  // `density` is the share of pixels that get a speck, and `strength` is the darkest speck's opacity.
  tile(color, density, strength, size = 256) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    const image = context.createImageData(size, size);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < image.data.length; i += 4) {
      const speck = random();
      const opacity = random();
      if (speck < density) image.data.set([r, g, b, Math.round(opacity * strength * 255)], i);
    }
    context.putImageData(image, 0, 0);
    return canvas;
  },

  // Covers the whole canvas with a tile, one speck to one device pixel.
  cover(tile) {
    const context = drawingContext;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = context.createPattern(tile, 'repeat');
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    context.restore();
  },
};
