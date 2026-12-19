import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const runFfmpegFrame = async (ffmpegPath, videoPath, timestamp, outPath) => {
  await execFileAsync(ffmpegPath, [
    "-y",
    "-ss",
    timestamp,
    "-i",
    videoPath,
    "-vframes",
    "1",
    "-vf",
    "scale=320:-1",
    "-q:v",
    "4",
    outPath,
  ]);
};

export const extractThumbnail = async (videoPath) => {
  const ffmpegPath = process.env.FFMPEG_PATH || "ffmpeg";
  const outPath = path.join(os.tmpdir(), `locket-thumb-${crypto.randomUUID()}.jpg`);

  try {
    try {
      await runFfmpegFrame(ffmpegPath, videoPath, "00:00:01", outPath);
    } catch {
      // Fallback for videos shorter than 1 second
      await runFfmpegFrame(ffmpegPath, videoPath, "00:00:00", outPath);
    }
    return await fs.readFile(outPath);
  } finally {
    await fs.unlink(outPath).catch(() => {});
  }
};
