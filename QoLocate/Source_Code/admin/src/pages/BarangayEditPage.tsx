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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import PageSpinner from '@/components/common/PageSpinner';
import { optionalNumber, requiredNumber } from '@/lib/form';
import { getBarangay, updateBarangay } from '@/api/barangays';
import { refreshPoiCache } from '@/api/pipeline';
import type { Barangay } from '@/types';

const infoSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  latitude: requiredNumber('Latitude is required'),
  longitude: requiredNumber('Longitude is required'),
  population: optionalNumber,
});

type InfoInput = z.input<typeof infoSchema>;
type InfoValues = z.output<typeof infoSchema>;

export default function BarangayEditPage() {
  const { barangayId } = useParams<{ barangayId: string }>();
  const [barangay, setBarangay] = useState<Barangay | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const navigate = useNavigate();

  const infoForm = useForm<InfoInput, unknown, InfoValues>({
    resolver: zodResolver(infoSchema),
  });

  useEffect(() => {
    if (!barangayId) return;
    getBarangay(barangayId)
      .then((found) => {
        setBarangay(found);
        infoForm.reset({
          name: found.name,
          latitude: found.latitude,
          longitude: found.longitude,
          population: found.population ?? undefined,
        });
      })
      .catch(() => toast.error('Failed to load barangay'))
      .finally(() => setLoading(false));
  }, [barangayId]);

  const handleSaveInfo = async (values: InfoValues) => {
    if (!barangayId) return;
    setSaving(true);
    try {
      await updateBarangay(barangayId, values);
      toast.success('Barangay updated');
    } catch {
      toast.error('Failed to update barangay');
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshPois = async () => {
    if (!barangayId) return;
    setRefreshing(true);
    try {
      await refreshPoiCache(barangayId);
      toast.success('POI refresh started — this may take a moment (metered Google Places calls)');
    } catch {
      toast.error('Failed to start POI refresh');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (!barangay) return <p className="text-sm text-muted-foreground">Barangay not found</p>;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/barangays')}>
          <ArrowLeft />
          Back
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">Edit: {barangay.name}</h1>
      </div>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Barangay Information</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...infoForm}>
            <form onSubmit={infoForm.handleSubmit(handleSaveInfo)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={infoForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={infoForm.control}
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
                  control={infoForm.control}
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
                  control={infoForm.control}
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
                Save Info
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Nearby Points of Interest</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            POIs are fetched from Google Places and cached — they are not refreshed automatically.
            Run a refresh after adding or moving this barangay.
          </p>
          <Button variant="outline" disabled={refreshing} onClick={handleRefreshPois}>
            {refreshing && <Loader2 className="animate-spin" />}
            Refresh POIs for this barangay
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
