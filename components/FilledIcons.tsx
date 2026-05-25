interface IconProps {
  className?: string;
  size?: number;
}

export function FilledPlayIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M7 4.8v14.4c0 .9 1 1.4 1.8.9l11-7.2c.7-.5.7-1.5 0-2l-11-7.2C8 3.3 7 3.8 7 4.8Z" />
    </svg>
  );
}

export function FilledPauseIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M7 4h3.5c.7 0 1.2.5 1.2 1.2v13.6c0 .7-.5 1.2-1.2 1.2H7c-.7 0-1.2-.5-1.2-1.2V5.2C5.8 4.5 6.3 4 7 4Zm6.5 0H17c.7 0 1.2.5 1.2 1.2v13.6c0 .7-.5 1.2-1.2 1.2h-3.5c-.7 0-1.2-.5-1.2-1.2V5.2c0-.7.5-1.2 1.2-1.2Z" />
    </svg>
  );
}

export function FilledFullscreenIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4.8 4h5.1c.5 0 .8.3.8.8v1.1c0 .5-.3.8-.8.8H7.5v2.4c0 .5-.3.8-.8.8H5.6c-.5 0-.8-.3-.8-.8V4.8c0-.5.3-.8.8-.8Zm9.3 0h5.1c.5 0 .8.3.8.8v5.1c0 .5-.3.8-.8.8h-1.1c-.5 0-.8-.3-.8-.8V7.5h-2.4c-.5 0-.8-.3-.8-.8V5.6c0-.5.3-.8.8-.8ZM4.8 14.1h1.1c.5 0 .8.3.8.8v2.4h2.4c.5 0 .8.3.8.8v1.1c0 .5-.3.8-.8.8H4.8c-.5 0-.8-.3-.8-.8v-5.1c0-.5.3-.8.8-.8Zm13.3 0h1.1c.5 0 .8.3.8.8v5.1c0 .5-.3.8-.8.8h-5.1c-.5 0-.8-.3-.8-.8v-1.1c0-.5.3-.8.8-.8h2.4v-2.4c0-.5.3-.8.8-.8Z" />
    </svg>
  );
}

export function FilledExitFullscreenIcon({ className, size = 16 }: IconProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M9.9 4c.5 0 .8.3.8.8v5.1c0 .5-.3.8-.8.8H4.8c-.5 0-.8-.3-.8-.8V8.8c0-.5.3-.8.8-.8h2.4V5.6c0-.5.3-.8.8-.8h1.9Zm4.2 0H16c.5 0 .8.3.8.8v2.4h2.4c.5 0 .8.3.8.8v1.9c0 .5-.3.8-.8.8h-5.1c-.5 0-.8-.3-.8-.8V4.8c0-.5.3-.8.8-.8ZM4.8 13.3h5.1c.5 0 .8.3.8.8v5.1c0 .5-.3.8-.8.8H8c-.5 0-.8-.3-.8-.8v-2.4H4.8c-.5 0-.8-.3-.8-.8v-1.9c0-.5.3-.8.8-.8Zm9.3 0h5.1c.5 0 .8.3.8.8V16c0 .5-.3.8-.8.8h-2.4v2.4c0 .5-.3.8-.8.8h-1.9c-.5 0-.8-.3-.8-.8v-5.1c0-.5.3-.8.8-.8Z" />
    </svg>
  );
}
