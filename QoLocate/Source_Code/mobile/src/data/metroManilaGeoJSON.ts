import type { FeatureCollection, Polygon, MultiPolygon } from 'geojson';
import rawData from './metro_manila_boundaries.json';

export interface CityFeatureProperties {
  name: string;
}

export type MetroManilaGeoJSON = FeatureCollection<Polygon | MultiPolygon, CityFeatureProperties>;

export const metroManilaGeoJSON = rawData as MetroManilaGeoJSON;
