export function buildYouTubeWatchUrl(youtubeId: string, youtubeUrl?: string): string {
  if (
    youtubeUrl &&
    /^https:\/\/(www\.)?youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}/.test(youtubeUrl)
  ) {
    return youtubeUrl;
  }
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

export function buildYouTubeEmbedUrl(youtubeId: string, autoplay = true): string {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    fs: '1',
  });
  if (autoplay) {
    params.set('autoplay', '1');
  }
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?${params.toString()}`;
}

export function openExternalYouTubeUrl(url: string): 'telegram' | 'web' {
  if (typeof window !== 'undefined') {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            openLink?: (href: string, opts?: { try_instant_view?: boolean }) => void;
          };
        };
      }
    ).Telegram?.WebApp;

    if (tg && typeof tg.openLink === 'function') {
      tg.openLink(url);
      return 'telegram';
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return 'web';
}
