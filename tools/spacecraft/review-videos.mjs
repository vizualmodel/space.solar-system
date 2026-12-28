// Add seek tables/duration to local MediaRecorder captures without transcoding.
import fs from 'node:fs/promises';
import path from 'node:path';
import { Input, BufferSource, ALL_FORMATS, Output, BufferTarget, WebMOutputFormat, Conversion } from 'mediabunny';
const directory = process.argv[2];
if (!directory) throw Error('Usage: node tools/spacecraft/review-videos.mjs VIDEO_DIRECTORY');
for (const craft of ['jwst', 'roman']) {
  const input = new Input({source: new BufferSource(await fs.readFile(path.join(directory, `${craft}-slow-zoom.webm`))), formats: ALL_FORMATS});
  try {
    const duration = await input.computeDuration();
    if (duration < 23 || duration > 26) throw Error(`Unexpected ${craft} duration: ${duration}`);
    const target = new BufferTarget();
    const output = new Output({format: new WebMOutputFormat(), target});
    const conversion = await Conversion.init({input, output});
    if (!conversion.isValid || conversion.discardedTracks.length) throw Error(`Cannot remux ${craft}`);
    await conversion.execute();
    await fs.writeFile(path.join(directory, `${craft}-slow-zoom-seekable.webm`), new Uint8Array(target.buffer));
    console.log(JSON.stringify({craft, durationSeconds: duration, transcoded: false}));
  } finally { input.dispose(); }
}
