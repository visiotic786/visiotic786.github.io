// Makes videos and pictures smaller inside the browser.
let webp;
export async function toWebp(image, quality) {
  webp ??= import('./codecs/webp_enc.js').then(m => m.default({ noInitialRun: true }));
  const r = (await webp).encode(image.data, image.width, image.height, { quality: quality * 100, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50, filter_strength: 60, filter_sharpness: 0, filter_type: 1, partitions: 0, segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0, partition_limit: 0, alpha_compression: 1, alpha_filtering: 1, alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0, emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0, use_sharp_yuv: 0 });
  if (!r) throw new Error('This picture could not be made smaller. Try another one.');
  return new Blob([r], { type: 'image/webp' });
}
const LIMIT = 35e6;
export async function toMp4(file, max, job) {
  const m = await import('./codecs/mediabunny.mjs');
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  const v = await input.getPrimaryVideoTrack().catch(() => { throw new Error('The video could not be read. Save it as MP4 and try again.'); }); if (!v) throw new Error('This file has no video in it.');
  const w0 = await v.getDisplayWidth(), h0 = await v.getDisplayHeight(), sec = await input.computeDuration(), a = await input.getPrimaryAudioTrack();
  const k = Math.min(1, max / Math.max(w0, h0)), w = Math.round(w0 * k / 2) * 2, h = Math.round(h0 * k / 2) * 2, big = max > 1300;
  const light = await v.getCodec() === 'avc' && k === 1 && file.size * 8 / sec < (big ? 9e6 : 3.2e6);
  if (!light && !await m.canEncodeVideo('avc', { width: w, height: h })) throw new Error('This browser cannot make videos smaller. Update it, try Chrome, or add the video with the dashboard on your computer.');
  const output = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new m.BufferTarget() });
  // Long videos get a little less data per second so they still fit.
  const rate = Math.min(big ? 6.5e6 : 3.2e6, Math.max(9e5, LIMIT * 7 / sec - 16e4));
  const c = await m.Conversion.init({ input, output, tracks: 'primary', tags: {}, showWarnings: false, video: light ? { codec: 'avc' } : { codec: 'avc', width: w, height: h, fit: 'fill', bitrate: rate, allowTransformationMetadata: false }, audio: { codec: 'aac', bitrate: 16e4 } });
  if (a && c.discardedTracks.some(d => d.track.type === 'audio')) throw new Error('This browser cannot save the sound of this video. Update it, try Chrome, or add the video with the dashboard on your computer.');
  if (!c.isValid) throw new Error('The video could not be read. Save it as MP4 and try again.');
  c.onProgress = p => job.pct = Math.min(99, Math.round(p * 100));
  await c.execute().catch(e => { console.error(e); throw new Error('The video could not be made smaller. Save it as MP4 and try again.'); });
  const blob = new Blob([output.target.buffer], { type: 'video/mp4' });
  if (blob.size > LIMIT) throw new Error('The video is too large to send from the browser. Choose a shorter one, or add it with the dashboard on your computer.');
  return { blob, w, h, sec };
}
