# Composite

A Safelight extension that lays another photo from your catalogue over the one you're editing: a double exposure, a texture, a watermark. The other photo is drawn with its own edit, so you develop it as you would any photo, and it follows when you change that edit.

![Two gulls from another photo are laid over a sunset, blended with Multiply, and dragged up into the sky.](media/clip-gulls.webp)

## How to use it

1. Open **Composite** in Develop and choose a photo in its list, which holds the photos the Library grid shows. Or right-click a photo in the Library grid and choose **Composite onto the open photo**. To blend the photo with itself, choose **This photo** at the top of the list, or that menu item on the open photo.
2. Click **Place** to put handles on the photo. Drag anywhere to move the other photo, drag a corner to size it about its centre, and drag the knob above its top edge to turn it. Click **Done**, or press Esc, when it sits where you want it. Each drag is one undo step.
3. Choose a **Blend mode**: Screen or Lighten for a double exposure, Overlay or Soft Light for a texture, Normal for a watermark. With This photo, Multiply darkens it, Screen lightens it and Soft Light adds contrast; Normal leaves it as it is. There are sixteen, the same as Paint Layers'.
4. Set the **Opacity**, and fine-tune the **Size** (percent of the largest that fits inside the photo as it is cropped) and **Rotation** (degrees, clockwise) with the sliders.
5. **Remove** takes the other photo off, or stops blending the photo with itself.

### In a mask

Composite can be added to a mask from the Masking panel's Adjust menu. There it has its own **Blend mode** and **Opacity**, and shows the photo chosen in the Composite panel where it sits there, inside the mask only. To show the other photo only inside masks, set the Composite panel's Opacity to 0.

With This photo chosen, a mask blends the photo with itself where it covers: Multiply to burn a sky in, Screen to open a shadow.

## Things to know

- At 100 % the other photo is as large as it can be inside the photo as you see it cropped, keeping its own shape. It is placed in that frame, so a later crop or straighten keeps it where it was in the frame, upright and sized to the new frame, never left outside it.
- The blend works on the colour you see, after the tone and colour tools, as in a layered editor. Export matches what you see: Develop draws the other photo at the size it draws the photo you're editing, and an export draws it as large as Safelight holds one texture, about 5000 px on the long edge of a 3:2 frame (4095 px for a square one).
- The other photo is drawn without its own Composite. A photo can't be laid over a photo that already shows it, laid over it directly or through other photos.
- This photo blends the photo's colour as it reaches Composite, without its own Composite, in the photo panel and in every mask. It always lines up with the photo, so there is nothing to place, and nothing to wait for: the view, thumbnails and exports blend it alike.
- While the other photo is being drawn (a RAW can take several seconds) the panel says so. If it is removed from the catalogue, or its original can't be read, nothing is drawn, and the list's tooltip says why. Moving or renaming it doesn't matter.
- When you change the other photo's edit, or save its file again in another app, the photos it is laid over redraw it the next time they are drawn. On Safelight before 3.3.1, they may keep drawing the old file. A grid thumbnail drawn before keeps its look until the photo is next edited.
- Paste Settings carries the other photo, its placement and blending to the photos you paste onto. This photo stays each photo's own: every photo you paste onto is blended with itself.
- When Fill Edges fills the corners a straighten leaves empty, the other photo carries straight on into them, on the photo and in masks (Safelight 3.3.1 or newer).
- At Opacity 0 with no masks using it, Composite costs nothing: the renderer leaves it out.

## Languages

From 1.1.0, on Safelight 3.2.11 or newer, the panel, the handles, the grid's menu item and the notices follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Licence

GPL-3.0-or-later. See `LICENSE`.
