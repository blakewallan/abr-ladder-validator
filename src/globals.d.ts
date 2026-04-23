// Ambient declarations for parsers that ship JS-only.
// Kept minimal on purpose: rules consume attributes through runtime guards,
// not through these types.

declare module "m3u8-parser" {
  export class Parser {
    push(chunk: string): void;
    end(): void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    manifest: any;
  }
}

declare module "mpd-parser" {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function parse(manifestString: string, options?: { manifestUri?: string }): any;
}
