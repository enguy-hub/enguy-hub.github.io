import type { Polygon } from 'geojson';
import type { IndexStats } from './analysis';

export function download(name: string, type: string, content: BlobPart) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function downloadAoi(aoi: Polygon) {
  const collection = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { name: 'Area of interest' }, geometry: aoi }]
  };
  download('aoi.geojson', 'application/geo+json', JSON.stringify(collection, null, 2));
}

export function downloadSeries(indexId: string, stats: IndexStats[]) {
  const header = 'date,index,mean,p10,median,p90,clear_share,clear_pixels,scene_id';
  const rows = stats.map((entry) =>
    [
      entry.date,
      indexId.toUpperCase(),
      ...[entry.mean, entry.p10, entry.median, entry.p90, entry.clearShare].map((value) => value.toFixed(4)),
      entry.pixels,
      entry.sceneId
    ].join(',')
  );
  download(`${indexId}_time_series.csv`, 'text/csv', [header, ...rows].join('\n') + '\n');
}
