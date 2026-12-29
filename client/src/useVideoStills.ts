import { useEffect, useState } from "react";

/** One picture per video, kept for as long as the page is open. "" = the video could not be read. */
const stills = new Map<number, string>();

const WIDTH = 112;
const HEIGHT = 64;

/** Draw one frame of a video into a small image, without ever playing it. */
function grabStill(videoId: number): Promise<string> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const done = (picture: string) => {
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load(); // stop downloading the rest of the file
      resolve(picture);
    };
    const timer = setTimeout(() => done(""), 10_000);
    video.muted = true;
    video.preload = "auto";
    video.onloadeddata = () => {
      const canvas = document.createElement("canvas");
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const draw = canvas.getContext("2d");
      if (!draw) return done("");
      const scale = Math.max(WIDTH / video.videoWidth, HEIGHT / video.videoHeight); // like object-fit: cover
      const w = video.videoWidth * scale;
      const h = video.videoHeight * scale;
      draw.drawImage(video, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      done(canvas.toDataURL("image/jpeg", 0.7));
    };
    video.onerror = () => done("");
    video.src = `/media/${videoId}#t=0.1`;
  });
}

/**
 * Still pictures for the videos the songs use, by video id. Read one video at a time,
 * so a long song list never opens dozens of videos at once.
 */
export function useVideoStills(videoIds: number[]): ReadonlyMap<number, string> {
  const [ready, setReady] = useState<ReadonlyMap<number, string>>(() => new Map(stills));
  const wanted = [...new Set(videoIds)].sort((a, b) => a - b).join(",");

  useEffect(() => {
    let stopped = false;
    void (async () => {
      for (const id of wanted ? wanted.split(",").map(Number) : []) {
        if (stills.has(id)) continue;
        const picture = await grabStill(id);
        if (stopped) return;
        stills.set(id, picture);
        setReady(new Map(stills));
      }
      // Another list may have read some of these meanwhile: pick those up too.
      if (!stopped) setReady(new Map(stills));
    })();
    return () => {
      stopped = true;
    };
  }, [wanted]);

  return ready;
}
