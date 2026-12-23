import type { Series } from '../../core/skills';
import astral from './astral.json';
import gothic from './gothic.json';
import xianxia from './xianxia.json';

export interface ArtSpec {
  id: string;
  gender: 'female' | 'male';
  age: number;
  face: string;
  hair: string;
  outfit: string;
  pose: string;
  camera: string;
  background: string;
  palette: string;
}

export const ART = { astral, gothic, xianxia } as Record<Series, ArtSpec[]>;
