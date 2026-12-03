import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { optionalNumber, requiredNumber } from '@/lib/form';
import { cn } from '@/lib/utils';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import {
  listBarangays,
  createBarangay,
  deleteBarangay,
  getBarangayCitySummary,
} from '@/api/barangays';
import { listCities } from '@/api/cities';
import type { Barangay, BarangayCitySummary, City } from '@/types';

const PAGE_SIZE = 20;

const schema = z.object({
  city_id: z.string().min(1, 'Select a city'),
  name: z.string().min(1, 'Barangay name is required'),
  latitude: requiredNumber('Latitude is required'),
  longitude: requiredNumber('Longitude is required'),
  population: optionalNumber,
});

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

interface CityBarangaysProps {
  cityId: string;
  /** Bumped by the page after a create or delete so open lists refetch. */
  refreshKey: number;
  onDelete: (barangay: Barangay) => Promise<void>;
}

/** One city's barangays — fetched only when its row is expanded, and paged,
 *  because Manila alone has 897. */
function CityBarangays({ cityId, refreshKey, onDelete }: CityBarangaysProps) {
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  // Loading is derived: the rows on screen belong to whichever request last
  // finished, so any page/refresh change that hasn't landed yet reads as loading.
  const requestKey = `${page}:${refreshKey}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;
  const navigate = useNavigate();

  useEffect(() => {
    listBarangays(cityId, page, PAGE_SIZE)
      .then((data) => {
        setBarangays(data.barangays);
        setTotal(data.total);
      })
      .finally(() => setLoadedKey(`${page}:${refreshKey}`));
  }, [cityId, page, refreshKey]);

  const columns: Column<Barangay>[] = [
    {
      key: 'name',
      header: 'Barangay',
      cell: (b) => <span className="font-medium">{b.name}</span>,
    },
    {
      key: 'population',
      header: 'Population',
      className: 'tabular-nums',
      cell: (b) => b.population?.toLocaleString() ?? '-',
    },
    {
      key: 'actions',
      header: '',
      className: 'w-40 text-right',
      cell: (b) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => navigate(`/barangays/${b.id}`)}>
            <Pencil />
            Edit
          </Button>
          <ConfirmDialog
            trigger={
              <Button size="icon-sm" variant="destructive" aria-label="Delete barangay">
                <Trash2 />
              </Button>
            }
            title="Delete this barangay?"
            description="This also removes its cached nearby places. This cannot be undone."
            confirmLabel="Delete"
            destructive
            onConfirm={() => onDelete(b)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="border-t bg-muted/30 px-4 pb-4">
      <DataTable
        columns={columns}
        rows={barangays}
        rowKey={(b) => b.id}
        loading={loading}
        emptyMessage="No barangays in this city yet"
        minWidth={600}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={setPage}
        label="barangays"
      />
    </div>
  );
}

export default function BarangaysPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [summary, setSummary] = useState<Record<string, BarangayCitySummary>>({});
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { city_id: '', name: '' },
  });

  const fetchSummary = () =>
    getBarangayCitySummary().then((rows) =>
      setSummary(Object.fromEntries(rows.map((r) => [r.city_id, r])))
    );

  useEffect(() => {
    Promise.all([
      listCities().then((list) =>
        setCities([...list].sort((a, b) => a.name.localeCompare(b.name)))
      ),
      fetchSummary(),
    ]).finally(() => setLoading(false));
  }, []);

  const toggleCity = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const refresh = () => {
    setRefreshKey((k) => k + 1);
    fetchSummary();
  };

  const handleCreate = async (values: FormValues) => {
    setCreating(true);
    try {
      await createBarangay(values);
      toast.success('Barangay created');
      setModalOpen(false);
      form.reset({ city_id: '', name: '' });
      // Open the city it went into, so the new row is visible straight away.
      setExpanded((prev) => new Set(prev).add(values.city_id));
      refresh();
    } catch {
      toast.error('Failed to create barangay');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (barangay: Barangay) => {
    try {
      await deleteBarangay(barangay.id);
      toast.success('Barangay deleted');
      refresh();
    } catch {
      toast.error('Failed to delete barangay');
    }
  };

  return (
    <div>
      <PageHeader
        title="Barangays by City"
        description="Explore Areas data. Expand a city to see and edit its barangays."
        actions={
          <Dialog open={modalOpen} onOpenChange={setModalOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus />
                Add Barangay
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Barangay</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form
                  id="create-barangay"
                  onSubmit={form.handleSubmit(handleCreate)}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="city_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City</FormLabel>
                        <Select value={field.value || undefined} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select a city" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {cities.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Barangay Name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="latitude"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Latitude</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step={0.0001}
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="longitude"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Longitude</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step={0.0001}
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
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
                </form>
              </Form>
              <DialogFooter>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" form="create-barangay" disabled={creating}>
                  {creating && <Loader2 className="animate-spin" />}
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="overflow-hidden rounded-lg border bg-card">
        {loading
          ? Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="border-b px-4 py-3 last:border-b-0">
                <Skeleton className="h-5 w-48" />
              </div>
            ))
          : cities.map((city) => {
              const open = expanded.has(city.id);
              const counts = summary[city.id];
              return (
                <div key={city.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => toggleCity(city.id)}
                    aria-expanded={open}
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50',
                      open && 'bg-muted/50'
                    )}
                  >
                    {open ? (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex-1 font-medium">{city.name}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {(counts?.barangays ?? 0).toLocaleString()} barangays
                      {counts?.with_places ? ` · ${counts.with_places} with nearby places` : ''}
                    </span>
                  </button>
                  {open && (
                    <CityBarangays
                      cityId={city.id}
                      refreshKey={refreshKey}
                      onDelete={handleDelete}
                    />
                  )}
                </div>
              );
            })}
      </div>
    </div>
  );
}
