import type { Ink, ThemeId } from '../model/types';

export interface Theme {
  id: ThemeId;
  name: string;
  paper: string;
  frame: string; // field border
  hash: string; // hash marks
  ink: Record<Ink, string>;
  offense: string; // linemen and offensive symbols
  defense: string; // defensive letters
  header: string;
  headerMuted: string;
  los: string; // line of scrimmage
  ball: string;
  printable: boolean;
}

// GA Draw card colors: blue and orange for the two stunt players, magenta for
// pressure, teal for coverage. Color only helps reading; lines and numbers
// carry the meaning.
const COLOR_INKS: Record<Ink, string> = {
  ink: '#111111',
  red: '#C2410C',
  blue: '#1D4ED8',
  green: '#0F766E',
  orange: '#B45309',
  purple: '#9D174D',
};

export const THEMES: Record<ThemeId, Theme> = {
  print: {
    id: 'print',
    name: 'Print',
    paper: '#ffffff',
    frame: '#111111',
    hash: '#9AA3AE',
    ink: COLOR_INKS,
    offense: '#16181d',
    defense: '#16181d',
    header: '#111111',
    headerMuted: '#5B6573',
    los: '#B6C0CC',
    ball: '#7C4A1E',
    printable: true,
  },
  mono: {
    id: 'mono',
    name: 'Grayscale',
    paper: '#ffffff',
    frame: '#000000',
    hash: '#000000',
    ink: { ink: '#000', red: '#000', blue: '#444', green: '#222', orange: '#333', purple: '#555' },
    offense: '#000000',
    defense: '#000000',
    header: '#000000',
    headerMuted: '#000000',
    los: '#999999',
    ball: '#111111',
    printable: true,
  },
  chalk: {
    id: 'chalk',
    name: 'Chalkboard',
    paper: '#1f3a2e',
    frame: '#e9efe6',
    hash: '#c9d6c7',
    ink: {
      ink: '#f4f6ef',
      red: '#ff8a8a',
      blue: '#8cc8ff',
      green: '#b6f09c',
      orange: '#ffc078',
      purple: '#d2b4ff',
    },
    offense: '#f4f6ef',
    defense: '#ffe680',
    header: '#f4f6ef',
    headerMuted: '#b8c9b5',
    los: '#7f9a86',
    ball: '#c9a26b',
    printable: false,
  },
  night: {
    id: 'night',
    name: 'Night',
    paper: '#12151c',
    frame: '#3a4252',
    hash: '#4b5468',
    ink: {
      ink: '#e8ebf2',
      red: '#ff5d6c',
      blue: '#5b9bff',
      green: '#3ddc84',
      orange: '#ffab40',
      purple: '#b48cff',
    },
    offense: '#e8ebf2',
    defense: '#ffd54a',
    header: '#e8ebf2',
    headerMuted: '#8a93a6',
    los: '#3a4252',
    ball: '#c9a26b',
    printable: false,
  },
};

export const INK_ORDER: Ink[] = ['ink', 'red', 'blue', 'green', 'orange', 'purple'];
