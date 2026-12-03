import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';
import { MapPin, TrendingUp, User, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import PageSpinner from '@/components/common/PageSpinner';
import {
  getStats,
  getScoreDistribution,
  getUserGrowth,
  getDomainAverages,
  type DomainAverage,
} from '@/api/dashboard';
import type { DashboardStats, ScoreDistribution, UserGrowth } from '@/types';

const CHART_PRIMARY = '#4f46e5';
const CHART_ACCENT = '#7c3aed';

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: '1px solid var(--border)',
  fontSize: 12,
} as const;

function StatCard({
  title,
  value,
  icon: Icon,
  suffix,
}: {
  title: string;
  value: number | string | undefined;
  icon: React.ElementType;
  suffix?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-1">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tabular-nums">
            {value ?? '—'}
            {suffix && <span className="ml-1 text-sm font-normal text-muted-foreground">{suffix}</span>}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [scores, setScores] = useState<ScoreDistribution[]>([]);
  const [growth, setGrowth] = useState<UserGrowth[]>([]);
  const [domainAvgs, setDomainAvgs] = useState<DomainAverage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getStats(), getScoreDistribution(), getUserGrowth(), getDomainAverages()])
      .then(([s, sc, g, da]) => {
        setStats(s);
        setScores(sc);
        setGrowth(g);
        setDomainAvgs(da);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSpinner />;

  return (
    <div>
      <PageHeader title="Dashboard" />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Total Users" value={stats?.total_users} icon={Users} />
        <StatCard title="Verified" value={stats?.verified_users} icon={User} />
        <StatCard title="Cities" value={stats?.total_cities} icon={MapPin} />
        <StatCard
          title="Avg QoL"
          value={stats?.avg_qol_score != null ? stats.avg_qol_score.toFixed(1) : undefined}
          icon={TrendingUp}
          suffix="/ 100"
        />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Average Score per Domain (Metro Manila)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={domainAvgs} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <XAxis
                  dataKey="domain"
                  fontSize={11}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={60}
                />
                <YAxis domain={[0, 100]} fontSize={11} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) => [`${value}`, 'Average']}
                />
                <Bar dataKey="average" fill={CHART_ACCENT} name="Average Score" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>

            <div className="mt-4 border-t pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Domain leaders (unweighted score)
              </p>
              <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                {domainAvgs.filter((d) => d.leaderCity != null).map((d) => (
                  <li key={d.domain} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">{d.domain}</span>
                    <span className="font-medium">
                      {d.leaderCity}{' '}
                      <span className="tabular-nums text-muted-foreground">
                        ({(d.leaderScore ?? 0).toFixed(1)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Domain Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={domainAvgs} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid />
                <PolarAngleAxis dataKey="domain" fontSize={11} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} />
                <Radar dataKey="average" stroke={CHART_ACCENT} fill={CHART_ACCENT} fillOpacity={0.3} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Overall QoL Score by City</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={scores} margin={{ top: 5, right: 20, bottom: 60, left: 0 }}>
                <XAxis dataKey="city" angle={-45} textAnchor="end" height={80} fontSize={11} />
                <YAxis domain={[0, 100]} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="overall" fill={CHART_PRIMARY} name="Overall Score" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>User Signups (Weekly)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={growth} margin={{ top: 5, right: 20, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="week" fontSize={11} angle={-30} textAnchor="end" />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke={CHART_PRIMARY}
                  strokeWidth={2}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
