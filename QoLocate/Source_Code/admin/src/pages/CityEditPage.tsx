import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import PageSpinner from '@/components/common/PageSpinner';
import { optionalNumber, rangeNumber } from '@/lib/form';
import { listCities, updateCity, updateScores } from '@/api/cities';
import type { City } from '@/types';

const DOMAIN_LABELS = {
  housing_score: 'Housing & Living',
  income_score: 'Income & Employment',
  health_score: 'Health & Healthcare',
  urban_dev_score: 'Urban Development',
  education_score: 'Education',
  environment_score: 'Environment',
  cost_living_score: 'Cost of Living',
} as const;

type ScoreField = keyof typeof DOMAIN_LABELS;

const scoreNumber = rangeNumber(0, 100, 'Must be 0–100');

const citySchema = z.object({
  population: optionalNumber,
  area_sqkm: optionalNumber,
  latitude: optionalNumber,
  longitude: optionalNumber,
});

const scoreSchema = z.object(
  Object.fromEntries(Object.keys(DOMAIN_LABELS).map((k) => [k, scoreNumber])) as Record<
    ScoreField,
    typeof scoreNumber
  >
);

type CityInput = z.input<typeof citySchema>;
type CityValues = z.output<typeof citySchema>;
type ScoreInput = z.input<typeof scoreSchema>;
type ScoreValues = z.output<typeof scoreSchema>;

export default function CityEditPage() {
  const { cityId } = useParams<{ cityId: string }>();
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const cityForm = useForm<CityInput, unknown, CityValues>({
    resolver: zodResolver(citySchema),
  });
  const scoreForm = useForm<ScoreInput, unknown, ScoreValues>({
    resolver: zodResolver(scoreSchema),
    defaultValues: Object.fromEntries(
      Object.keys(DOMAIN_LABELS).map((k) => [k, 0])
    ) as ScoreInput,
  });

  useEffect(() => {
    listCities()
      .then((cities) => {
        const found = cities.find((c) => c.id === cityId);
        if (!found) return;
        setCity(found);
        cityForm.reset({
          population: found.population,
          area_sqkm: found.area_sqkm,
          latitude: found.latitude,
          longitude: found.longitude,
        });
        if (found.qol) {
          scoreForm.reset(
            Object.fromEntries(
              (Object.keys(DOMAIN_LABELS) as ScoreField[]).map((k) => [k, found.qol![k] ?? 0])
            ) as ScoreInput
          );
        }
      })
      .finally(() => setLoading(false));
  }, [cityId]);

  const handleSaveCity = async (values: CityValues) => {
    if (!cityId) return;
    setSaving(true);
    try {
      await updateCity(cityId, values);
      toast.success('City updated');
    } catch {
      toast.error('Failed to update city');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScores = async (values: ScoreValues) => {
    if (!cityId) return;
    setSaving(true);
    try {
      await updateScores(cityId, values);
      toast.success('Scores updated');
    } catch {
      toast.error('Failed to update scores');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (!city) return <p className="text-sm text-muted-foreground">City not found</p>;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/cities')}>
          <ArrowLeft />
          Back
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">Edit: {city.name}</h1>
      </div>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>City Information</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...cityForm}>
            <form onSubmit={cityForm.handleSubmit(handleSaveCity)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField
                  control={cityForm.control}
                  name="population"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Population</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={cityForm.control}
                  name="area_sqkm"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Area (sq km)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={cityForm.control}
                  name="latitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Latitude</FormLabel>
                      <FormControl>
                        <Input type="number" step={0.0001} {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={cityForm.control}
                  name="longitude"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Longitude</FormLabel>
                      <FormControl>
                        <Input type="number" step={0.0001} {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                Save City Info
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>QoL Domain Scores</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...scoreForm}>
            <form onSubmit={scoreForm.handleSubmit(handleSaveScores)} className="space-y-5">
              {(Object.entries(DOMAIN_LABELS) as [ScoreField, string][]).map(([field, label]) => (
                <FormField
                  key={field}
                  control={scoreForm.control}
                  name={field}
                  render={({ field: f }) => (
                    <FormItem>
                      <FormLabel>{label}</FormLabel>
                      <div className="flex items-center gap-4">
                        <Slider
                          className="flex-1"
                          min={0}
                          max={100}
                          step={1}
                          value={[Number(f.value) || 0]}
                          onValueChange={([v]) => f.onChange(v)}
                        />
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            className="w-24 tabular-nums"
                            {...f}
                            value={f.value ?? ''}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}

              <Separator />

              <p className="text-sm text-muted-foreground">
                Overall score is automatically recalculated using the weighted formula: Housing 15%,
                Income 20%, Health 15%, Urban Dev 15%, Education 15%, Environment 10%, Cost of
                Living 10%.
              </p>

              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                Save Scores
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
