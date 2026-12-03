import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import ToneBadge from '@/components/common/ToneBadge';
import { scoreTone } from '@/lib/tone';
import { listCities } from '@/api/cities';
import { exportCities } from '@/api/exports';
import type { City, QoLScore } from '@/types';

export default function CitiesPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    listCities()
      .then(setCities)
      .finally(() => setLoading(false));
  }, []);

  const scoreCol = (header: string, field: keyof QoLScore): Column<City> => ({
    key: field,
    header,
    className: 'w-20 text-center',
    cell: (city) => {
      const score = city.qol?.[field] as number | undefined;
      return score != null ? (
        <ToneBadge tone={scoreTone(score)}>{score}</ToneBadge>
      ) : (
        <span className="text-muted-foreground">-</span>
      );
    },
  });

  const columns: Column<City>[] = [
    {
      key: 'name',
      header: 'City',
      className: 'w-36',
      cell: (city) => <span className="font-medium">{city.name}</span>,
    },
    {
      key: 'population',
      header: 'Population',
      className: 'w-32 tabular-nums',
      cell: (city) => city.population?.toLocaleString() ?? '-',
    },
    scoreCol('Overall', 'overall_score'),
    scoreCol('Housing', 'housing_score'),
    scoreCol('Income', 'income_score'),
    scoreCol('Health', 'health_score'),
    scoreCol('Urban', 'urban_dev_score'),
    scoreCol('Education', 'education_score'),
    scoreCol('Environ', 'environment_score'),
    scoreCol('Cost', 'cost_living_score'),
    {
      key: 'actions',
      header: '',
      className: 'w-24 text-right',
      cell: (city) => (
        <Button size="sm" variant="outline" onClick={() => navigate(`/cities/${city.id}`)}>
          <Pencil />
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Cities & QoL Scores"
        actions={
          <Button
            variant="outline"
            onClick={() => exportCities().then(() => toast.success('Cities exported'))}
          >
            <Download />
            Export CSV
          </Button>
        }
      />
      <DataTable
        columns={columns}
        rows={cities}
        rowKey={(city) => city.id}
        loading={loading}
        emptyMessage="No cities found"
        minWidth={1200}
      />
    </div>
  );
}
