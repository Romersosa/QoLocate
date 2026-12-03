import api from './api';
import {MethodologyDomain} from '../types';

// The backend derives these from the same modules the scoring pipeline reads,
// so the screen can never drift from the scores it is explaining.
type RawDataSource = {
  name: string;
  dataset: string;
  year: number;
  url: string;
  type: string;
};

type RawMethodologyDomain = {
  domain: string;
  label: string;
  description: string;
  weight: number;
  primary_indicator: string;
  formula_plain: string;
  normalization_method: string;
  data_source: RawDataSource;
  international_reference: string;
};

// Matches the envelope every endpoint returns; see cityService.
type Wrapped<T> = {data: T; success: boolean};

export const methodologyService = {
  async getMethodology(): Promise<MethodologyDomain[]> {
    const res = await api.get<Wrapped<{domains: RawMethodologyDomain[]}>>(
      '/methodology',
    );
    return (res.data.data.domains ?? []).map(d => ({
      domain: d.domain,
      label: d.label,
      description: d.description,
      weight: d.weight,
      primaryIndicator: d.primary_indicator,
      formulaPlain: d.formula_plain,
      normalizationMethod: d.normalization_method,
      dataSource: {
        name: d.data_source.name,
        dataset: d.data_source.dataset,
        year: d.data_source.year,
        url: d.data_source.url,
        type: d.data_source.type,
      },
      internationalReference: d.international_reference,
    }));
  },
};

export default methodologyService;
