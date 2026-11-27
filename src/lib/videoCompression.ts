const MAX_VIDEO_SIZE_BYTES = 10 * 1024 * 1024;
const TARGET_VIDEO_SIZE_BYTES = 8.5 * 1024 * 1024;

type CaptureableVideoElement = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  webkitCaptureStream?: () => MediaStream;
};

const getRecorderMimeType = (): string | undefined => {
  if (typeof MediaRecorder === 'undefined') return undefined;

  return [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/mp4',
  ].find((mimeType) => MediaRecorder.isTypeSupported(mimeType));
};

const recordVideo = async (file: File, mimeType: string, videoBitrate: number): Promise<Blob> => {
  const sourceUrl = URL.createObjectURL(file);
  const video = document.createElement('video') as CaptureableVideoElement;
  video.preload = 'auto';
  video.playsInline = true;

  let stream: MediaStream | undefined;
  let timeoutId: number | undefined;

  try {
    const metadataReady = new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('The selected video could not be opened.'));
    });
    video.src = sourceUrl;
    await metadataReady;

    const capture = video.captureStream ?? video.webkitCaptureStream;
    if (!capture) {
      throw new Error('This browser cannot compress videos. Try a video under 10 MB or use a supported browser.');
    }

    stream = capture.call(video);
    if (stream.getVideoTracks().length === 0) {
      throw new Error('The selected video has no video track to compress.');
    }

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: videoBitrate,
      audioBitsPerSecond: 64_000,
    });

    const recording = new Promise<Blob>((resolve, reject) => {
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => reject(new Error('The browser failed while compressing this video.'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      video.onended = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };

      timeoutId = window.setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Video compression took too long. Try a shorter video.'));
      }, Math.max(video.duration * 1.5 + 30, 60) * 1000);

      recorder.start(1000);
    });

    try {
      await video.play();
      return await recording;
    } catch (error) {
      if (recorder.state !== 'inactive') recorder.stop();
      throw error;
    }
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    video.pause();
    video.removeAttribute('src');
    video.load();
    stream?.getTracks().forEach((track) => track.stop());
    URL.revokeObjectURL(sourceUrl);
  }
};

export const compressVideoFile = async (file: File): Promise<File> => {
  if (file.size <= MAX_VIDEO_SIZE_BYTES) return file;

  const mimeType = getRecorderMimeType();
  if (!mimeType) {
    throw new Error('This browser cannot compress videos. Try a video under 10 MB or use a supported browser.');
  }

  const sourceUrl = URL.createObjectURL(file);
  const metadataVideo = document.createElement('video');
  metadataVideo.preload = 'metadata';

  let duration: number;
  try {
    const metadataReady = new Promise<number>((resolve, reject) => {
      metadataVideo.onloadedmetadata = () => resolve(metadataVideo.duration);
      metadataVideo.onerror = () => reject(new Error('The selected video could not be opened.'));
    });
    metadataVideo.src = sourceUrl;
    duration = await metadataReady;
  } finally {
    metadataVideo.removeAttribute('src');
    URL.revokeObjectURL(sourceUrl);
  }

  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('The video duration could not be read, so it cannot be compressed.');
  }

  let bitrate = Math.min(
    5_000_000,
    Math.max(96_000, Math.floor((TARGET_VIDEO_SIZE_BYTES * 8 * 0.8) / duration))
  );

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const compressed = await recordVideo(file, mimeType, bitrate);
    if (compressed.size <= MAX_VIDEO_SIZE_BYTES) {
      const extension = compressed.type.includes('webm') ? 'webm' : 'mp4';
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'video';
      return new File([compressed], `${baseName}-compressed.${extension}`, {
        type: compressed.type,
      });
    }

    bitrate = Math.max(64_000, Math.floor(bitrate * (TARGET_VIDEO_SIZE_BYTES / compressed.size) * 0.85));
  }

  throw new Error('The video could not be compressed under 10 MB. Try a shorter or lower-resolution video.');
};

export { MAX_VIDEO_SIZE_BYTES };
